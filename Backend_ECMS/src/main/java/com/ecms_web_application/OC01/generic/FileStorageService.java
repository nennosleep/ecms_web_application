package com.ecms_web_application.OC01.generic;

import com.ecms_web_application.OC01.exception.ErrorHandler;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
public class FileStorageService {

    private static final String UPLOADS_PREFIX = "/uploads/";
    private static final int UPLOADS_PREFIX_LEN = UPLOADS_PREFIX.length();

    /** Dung lượng tối đa mặc định: 50 MB cho public upload, 20 MB cho private file/PDF. */
    private static final long DEFAULT_MAX_PUBLIC_BYTES = 50L * 1024 * 1024;
    private static final long DEFAULT_MAX_PRIVATE_BYTES = 20L * 1024 * 1024;

    /** Chỉ cho phép extension chữ thường/số, độ dài 1..10 ký tự (không dấu chấm, không ký tự đặc biệt). */
    private static final Pattern SAFE_EXT_PATTERN = Pattern.compile("^[a-z0-9]{1,10}$");

    /** Whitelist đuôi file hợp lệ cho thư mục public (/uploads). */
    private static final Set<String> ALLOWED_PUBLIC_EXTENSIONS = Set.of(
            "jpg", "jpeg", "png", "gif", "webp",
            "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv",
            "mp3", "wav", "m4a", "ogg", "mp4", "webm", "zip"
    );

    /** Whitelist đuôi file hợp lệ cho thư mục private (chứng chỉ, bảng điểm, hồ sơ nội bộ). */
    private static final Set<String> ALLOWED_PRIVATE_EXTENSIONS = Set.of(
            "pdf", "jpg", "jpeg", "png", "webp", "doc", "docx", "xlsx"
    );

    /** Ánh xạ extension -> tiền tố MIME type hợp lệ để phát hiện giả mạo đuôi file cơ bản. */
    private static final Map<String, Set<String>> EXTENSION_MIME_PREFIXES = Map.ofEntries(
            Map.entry("jpg", Set.of("image/jpeg")),
            Map.entry("jpeg", Set.of("image/jpeg")),
            Map.entry("png", Set.of("image/png")),
            Map.entry("gif", Set.of("image/gif")),
            Map.entry("webp", Set.of("image/webp")),
            Map.entry("pdf", Set.of("application/pdf")),
            Map.entry("doc", Set.of("application/msword", "application/octet-stream")),
            Map.entry("docx", Set.of("application/vnd.openxmlformats-officedocument", "application/zip", "application/octet-stream")),
            Map.entry("xls", Set.of("application/vnd.ms-excel", "application/octet-stream")),
            Map.entry("xlsx", Set.of("application/vnd.openxmlformats-officedocument", "application/zip", "application/octet-stream")),
            Map.entry("ppt", Set.of("application/vnd.ms-powerpoint", "application/octet-stream")),
            Map.entry("pptx", Set.of("application/vnd.openxmlformats-officedocument", "application/zip", "application/octet-stream")),
            Map.entry("txt", Set.of("text/plain")),
            Map.entry("csv", Set.of("text/csv", "text/plain", "application/vnd.ms-excel")),
            Map.entry("mp3", Set.of("audio/mpeg", "audio/mp3")),
            Map.entry("wav", Set.of("audio/wav", "audio/x-wav", "audio/wave")),
            Map.entry("m4a", Set.of("audio/mp4", "audio/x-m4a", "video/mp4")),
            Map.entry("ogg", Set.of("audio/ogg", "application/ogg")),
            Map.entry("mp4", Set.of("video/mp4")),
            Map.entry("webm", Set.of("video/webm", "audio/webm")),
            Map.entry("zip", Set.of("application/zip", "application/x-zip-compressed", "application/octet-stream"))
    );

    /** Root tuyệt đối, đã normalize — mọi path phải nằm dưới đây. */
    private final Path fileStorageLocation;

    /** Thư mục riêng tư (chứng chỉ...) — KHÔNG được serve trực tiếp qua /uploads/**. */
    private final Path privateStorageLocation;

    public FileStorageService() {
        this.fileStorageLocation = Paths.get("uploads")
                .toAbsolutePath()
                .normalize();
        this.privateStorageLocation = Paths.get("private-storage")
                .toAbsolutePath()
                .normalize();
        try {
            Files.createDirectories(this.fileStorageLocation);
            Files.createDirectories(this.privateStorageLocation);
        } catch (IOException ex) {
            throw new RuntimeException("Could not create upload directory", ex);
        }
    }

    // ============================================================
    // PATH SAFETY — 4 LỚP DEFENSE (BAO GỒM SYMLINK MỌI THƯ MỤC CHA)
    // ============================================================

    private Path resolveSafePath(String input) {
        if (input == null || input.trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn không hợp lệ");
        }
        return resolveUnder(this.fileStorageLocation, stripUploadsPrefix(input.trim()));
    }

    /**
     * Resolve đường dẫn tương đối dưới root cho trước:
     * 1. Reject null/empty & absolute path.
     * 2. Resolve + normalize.
     * 3. Kiểm tra target nằm dưới root.
     * 4. Duyệt từng thư mục cha từ root -> target và reject mọi symlink trung gian lẫn đích.
     */
    private Path resolveUnder(Path root, String input) {
        if (input == null || input.trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn không hợp lệ");
        }

        // Lớp 1: reject absolute path
        Path raw = Paths.get(input.trim());
        if (raw.isAbsolute()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Không chấp nhận đường dẫn tuyệt đối");
        }

        // Lớp 2: resolve + normalize
        Path target = root.resolve(raw).normalize();

        // Lớp 3: PHẢI nằm dưới root
        if (!target.startsWith(root)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Đường dẫn vượt quá phạm vi cho phép");
        }

        // Lớp 4: kiểm tra symlink trên toàn bộ chuỗi thư mục cha từ root tới target
        rejectAnySymlinkAlongPath(root, target);

        return target;
    }

    private void rejectAnySymlinkAlongPath(Path root, Path target) {
        if (Files.exists(root) && Files.isSymbolicLink(root)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Symlink không được phép");
        }
        if (target.equals(root)) {
            return;
        }
        Path relative = root.relativize(target);
        Path current = root;
        for (Path segment : relative) {
            current = current.resolve(segment);
            if (Files.exists(current) && Files.isSymbolicLink(current)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                        "Symlink không được phép trên đường dẫn lưu trữ");
            }
        }
    }

    private String stripUploadsPrefix(String path) {
        if (path.startsWith(UPLOADS_PREFIX)) {
            return path.substring(UPLOADS_PREFIX_LEN);
        }
        return path;
    }

    private Path resolveSafeDirectory(String subFolder) {
        if (subFolder == null || subFolder.trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Thư mục không được để trống");
        }
        return resolveSafePath(subFolder);
    }

    // ============================================================
    // FILE & EXTENSION VALIDATION
    // ============================================================

    /**
     * Chuẩn hóa và kiểm tra đuôi file (trả về chuỗi có dấu chấm phía trước, vd: ".pdf").
     * Chặn path traversal, ký tự lạ, chữ hoa lẫn lộn và extension ngoài whitelist.
     */
    private String normalizeAndValidateExtension(String rawExtension, Set<String> allowedExtensions) {
        if (rawExtension == null || rawExtension.trim().isEmpty()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "File thiếu phần mở rộng (extension)");
        }
        String cleaned = rawExtension.trim().toLowerCase(Locale.ROOT);
        if (cleaned.startsWith(".")) {
            cleaned = cleaned.substring(1);
        }
        if (!SAFE_EXT_PATTERN.matcher(cleaned).matches()) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Phần mở rộng file chứa ký tự không hợp lệ");
        }
        if (!allowedExtensions.contains(cleaned)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Định dạng file '." + cleaned + "' không được hỗ trợ");
        }
        return "." + cleaned;
    }

    private String validateMultipartAndExtractExt(
            MultipartFile file,
            Set<String> allowedExtensions,
            long maxBytes
    ) {
        if (file.getSize() <= 0) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "File tải lên không được rỗng");
        }
        if (file.getSize() > maxBytes) {
            long maxMb = Math.max(1, maxBytes / (1024 * 1024));
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Dung lượng file vượt quá giới hạn cho phép (" + maxMb + " MB)");
        }

        String originalFileName = file.getOriginalFilename();
        if (originalFileName == null || !originalFileName.contains(".")) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Tên file phải có phần mở rộng hợp lệ");
        }

        String rawExt = originalFileName.substring(originalFileName.lastIndexOf("."));
        String normalizedExt = normalizeAndValidateExtension(rawExt, allowedExtensions);
        String extKey = normalizedExt.substring(1);

        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()) {
            String normalizedMime = contentType.trim().toLowerCase(Locale.ROOT);
            int semiIdx = normalizedMime.indexOf(';');
            if (semiIdx > 0) {
                normalizedMime = normalizedMime.substring(0, semiIdx).trim();
            }
            Set<String> expectedPrefixes = EXTENSION_MIME_PREFIXES.get(extKey);
            if (expectedPrefixes != null && !expectedPrefixes.isEmpty()) {
                final String mimeToCheck = normalizedMime;
                boolean matched = expectedPrefixes.stream().anyMatch(mimeToCheck::startsWith);
                if (!matched) {
                    throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                            "Loại nội dung MIME (" + contentType + ") không khớp với định dạng " + normalizedExt);
                }
            }
        }

        return normalizedExt;
    }

    private void validateBytesPayload(byte[] data, long maxBytes) {
        if (data.length > maxBytes) {
            long maxMb = Math.max(1, maxBytes / (1024 * 1024));
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Dung lượng dữ liệu vượt quá giới hạn cho phép (" + maxMb + " MB)");
        }
    }

    // ============================================================
    // STORE — PUBLIC STORAGE (/uploads)
    // ============================================================

    public String storeFile(MultipartFile file, String subFolder) throws IOException {
        return storeFile(file, subFolder, ALLOWED_PUBLIC_EXTENSIONS, DEFAULT_MAX_PUBLIC_BYTES);
    }

    public String storeFile(
            MultipartFile file,
            String subFolder,
            Set<String> allowedExtensions,
            long maxBytes
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            return null;
        }

        Set<String> effectiveAllowed = (allowedExtensions == null || allowedExtensions.isEmpty())
                ? ALLOWED_PUBLIC_EXTENSIONS : allowedExtensions;
        long effectiveMaxBytes = maxBytes > 0 ? maxBytes : DEFAULT_MAX_PUBLIC_BYTES;

        String validatedExtension = validateMultipartAndExtractExt(file, effectiveAllowed, effectiveMaxBytes);
        String fileName = UUID.randomUUID() + validatedExtension;

        Path targetDir;
        if (subFolder != null && !subFolder.isEmpty()) {
            targetDir = resolveSafeDirectory(subFolder);
            Files.createDirectories(targetDir);
            rejectAnySymlinkAlongPath(this.fileStorageLocation, targetDir);
        } else {
            targetDir = this.fileStorageLocation;
        }

        Path targetLocation = targetDir.resolve(fileName).normalize();
        if (!targetLocation.startsWith(this.fileStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
        }

        Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

        return this.fileStorageLocation.relativize(targetLocation)
                .toString().replace("\\", "/");
    }

    public String storeFileWithPrefix(MultipartFile file, String subFolder) throws IOException {
        String relativePath = storeFile(file, subFolder);
        return relativePath != null ? UPLOADS_PREFIX + relativePath : null;
    }

    public String storeFileWithPrefix(
            MultipartFile file,
            String subFolder,
            Set<String> allowedExtensions,
            long maxBytes
    ) throws IOException {
        String relativePath = storeFile(file, subFolder, allowedExtensions, maxBytes);
        return relativePath != null ? UPLOADS_PREFIX + relativePath : null;
    }

    /**
     * Chuẩn hóa tên nội dung thành slug an toàn cho tên file
     * (vd: "Tổng quan Format VSTEP B2" -> "tong_quan_format_vstep_b2").
     */
    public String buildSafeContentSlug(String contentTitle) {
        if (contentTitle == null || contentTitle.isBlank()) {
            return "content";
        }
        String noAccent = Normalizer.normalize(contentTitle.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D');

        String slug = noAccent.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "_")
                .replaceAll("^_+|_+$", "");

        if (slug.isEmpty()) {
            slug = "content";
        }
        return slug.length() > 80 ? slug.substring(0, 80).replaceAll("_+$", "") : slug;
    }

    /**
     * Lưu file vào thư mục public (/uploads) theo định dạng: {courseId}_{ten_noi_dung}{ext}
     * Ví dụ: courseId = 1294, contentTitle = "Tổng quan Format VSTEP B2"
     * -> 1294_tong_quan_format_vstep_b2.pdf
     */
    public String storeCourseContentFile(
            MultipartFile file,
            String subFolder,
            Integer courseId,
            String contentTitle
    ) throws IOException {
        return storeCourseContentFile(
                file,
                subFolder,
                courseId,
                contentTitle,
                ALLOWED_PUBLIC_EXTENSIONS,
                DEFAULT_MAX_PUBLIC_BYTES
        );
    }

    public String storeCourseContentFile(
            MultipartFile file,
            String subFolder,
            Integer courseId,
            String contentTitle,
            Set<String> allowedExtensions,
            long maxBytes
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            return null;
        }
        if (courseId == null) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Thiếu thông tin khóa học (courseId)");
        }

        Set<String> effectiveAllowed = (allowedExtensions == null || allowedExtensions.isEmpty())
                ? ALLOWED_PUBLIC_EXTENSIONS : allowedExtensions;
        long effectiveMaxBytes = maxBytes > 0 ? maxBytes : DEFAULT_MAX_PUBLIC_BYTES;

        String validatedExtension = validateMultipartAndExtractExt(file, effectiveAllowed, effectiveMaxBytes);
        String contentSlug = buildSafeContentSlug(contentTitle);
        String fileName = courseId + "_" + contentSlug + validatedExtension;

        Path targetDir;
        if (subFolder != null && !subFolder.isEmpty()) {
            targetDir = resolveSafeDirectory(subFolder);
            Files.createDirectories(targetDir);
            rejectAnySymlinkAlongPath(this.fileStorageLocation, targetDir);
        } else {
            targetDir = this.fileStorageLocation;
        }

        Path targetLocation = targetDir.resolve(fileName).normalize();
        if (!targetLocation.startsWith(this.fileStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
        }

        Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

        return this.fileStorageLocation.relativize(targetLocation)
                .toString().replace("\\", "/");
    }

    public String storeCourseContentFileWithPrefix(
            MultipartFile file,
            String subFolder,
            Integer courseId,
            String contentTitle
    ) throws IOException {
        String relativePath = storeCourseContentFile(file, subFolder, courseId, contentTitle);
        return relativePath != null ? UPLOADS_PREFIX + relativePath : null;
    }

    /**
     * Đổi tên file hiện có trong public storage sang dạng: {courseId}_{ten_noi_dung}{ext}
     * Trả về URL tương đối có prefix /uploads/... nếu thành công.
     */
    public String renameCourseContentFile(String currentFileUrl, Long courseId, String contentTitle) {
        if (currentFileUrl == null || currentFileUrl.isBlank() || courseId == null || isExternalUrl(currentFileUrl)) {
            return currentFileUrl;
        }
        try {
            Path sourceFile = resolveSafePath(currentFileUrl);
            if (!Files.exists(sourceFile) || !Files.isRegularFile(sourceFile)) {
                return currentFileUrl;
            }

            String originalName = sourceFile.getFileName().toString();
            String ext = getFileExtension(originalName);
            if (ext.isBlank()) {
                return currentFileUrl;
            }

            String slug = buildSafeContentSlug(contentTitle);
            String newFileName = courseId + "_" + slug + ext;

            Path parentDir = sourceFile.getParent() != null ? sourceFile.getParent() : this.fileStorageLocation;
            Path targetFile = parentDir.resolve(newFileName).normalize();
            if (!targetFile.startsWith(this.fileStorageLocation)) {
                throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
            }

            if (sourceFile.equals(targetFile)) {
                String rel = this.fileStorageLocation.relativize(targetFile).toString().replace("\\", "/");
                return UPLOADS_PREFIX + rel;
            }

            Files.move(sourceFile, targetFile, StandardCopyOption.REPLACE_EXISTING);
            String rel = this.fileStorageLocation.relativize(targetFile).toString().replace("\\", "/");
            return UPLOADS_PREFIX + rel;
        } catch (IOException e) {
            throw new ErrorHandler(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đổi tên file tài liệu khóa học");
        }
    }

    // ============================================================
    // STORE — PRIVATE STORAGE (private-storage)
    // ============================================================

    public String storePrivateFile(MultipartFile file, String subFolder) throws IOException {
        return storePrivateFile(file, subFolder, ALLOWED_PRIVATE_EXTENSIONS, DEFAULT_MAX_PRIVATE_BYTES);
    }

    public String storePrivateFile(
            MultipartFile file,
            String subFolder,
            Set<String> allowedExtensions,
            long maxBytes
    ) throws IOException {
        if (file == null || file.isEmpty()) {
            return null;
        }

        Set<String> effectiveAllowed = (allowedExtensions == null || allowedExtensions.isEmpty())
                ? ALLOWED_PRIVATE_EXTENSIONS : allowedExtensions;
        long effectiveMaxBytes = maxBytes > 0 ? maxBytes : DEFAULT_MAX_PRIVATE_BYTES;

        String validatedExtension = validateMultipartAndExtractExt(file, effectiveAllowed, effectiveMaxBytes);
        String fileName = UUID.randomUUID() + validatedExtension;

        Path targetDir;
        if (subFolder != null && !subFolder.isEmpty()) {
            targetDir = resolveUnder(this.privateStorageLocation, subFolder);
            Files.createDirectories(targetDir);
            rejectAnySymlinkAlongPath(this.privateStorageLocation, targetDir);
        } else {
            targetDir = this.privateStorageLocation;
        }

        Path targetLocation = targetDir.resolve(fileName).normalize();
        if (!targetLocation.startsWith(this.privateStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
        }

        Files.copy(file.getInputStream(), targetLocation, StandardCopyOption.REPLACE_EXISTING);

        return this.privateStorageLocation.relativize(targetLocation)
                .toString().replace("\\", "/");
    }

    public String storePrivateBytes(byte[] data, String subFolder, String fileExtension) throws IOException {
        return storePrivateBytes(data, subFolder, fileExtension, ALLOWED_PRIVATE_EXTENSIONS, DEFAULT_MAX_PRIVATE_BYTES);
    }

    public String storePrivateBytes(
            byte[] data,
            String subFolder,
            String fileExtension,
            Set<String> allowedExtensions,
            long maxBytes
    ) throws IOException {
        if (data == null || data.length == 0) {
            return null;
        }

        Set<String> effectiveAllowed = (allowedExtensions == null || allowedExtensions.isEmpty())
                ? ALLOWED_PRIVATE_EXTENSIONS : allowedExtensions;
        long effectiveMaxBytes = maxBytes > 0 ? maxBytes : DEFAULT_MAX_PRIVATE_BYTES;

        validateBytesPayload(data, effectiveMaxBytes);
        String normalizedExt = normalizeAndValidateExtension(fileExtension, effectiveAllowed);
        String fileName = UUID.randomUUID() + normalizedExt;

        Path targetDir;
        if (subFolder != null && !subFolder.isEmpty()) {
            targetDir = resolveUnder(this.privateStorageLocation, subFolder);
            Files.createDirectories(targetDir);
            rejectAnySymlinkAlongPath(this.privateStorageLocation, targetDir);
        } else {
            targetDir = this.privateStorageLocation;
        }

        Path targetLocation = targetDir.resolve(fileName).normalize();
        if (!targetLocation.startsWith(this.privateStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
        }

        Files.write(targetLocation, data);
        return this.privateStorageLocation.relativize(targetLocation)
                .toString().replace("\\", "/");
    }

    // ============================================================
    // PRIVATE STORAGE OPERATIONS (PATH, RESOURCE, EXISTS, COPY, MOVE, DELETE)
    // ============================================================

    public Path getPrivateFilePath(String relativePath) {
        return resolveUnder(this.privateStorageLocation, relativePath);
    }

    public Resource loadPrivateAsResource(String relativePath) {
        Path filePath = getPrivateFilePath(relativePath);
        return toReadableResource(filePath);
    }

    public boolean privateFileExists(String relativePath) {
        try {
            Path filePath = getPrivateFilePath(relativePath);
            return Files.exists(filePath) && Files.isRegularFile(filePath) && Files.isReadable(filePath);
        } catch (Exception e) {
            return false;
        }
    }

    public long getPrivateFileSize(String relativePath) throws IOException {
        Path filePath = getPrivateFilePath(relativePath);
        return Files.size(filePath);
    }

    public String getPrivateMimeType(String relativePath) {
        try {
            Path filePath = getPrivateFilePath(relativePath);
            String probed = Files.probeContentType(filePath);
            return probed != null ? probed : "application/octet-stream";
        } catch (IOException e) {
            return "application/octet-stream";
        }
    }

    public String copyPrivateFile(String sourceRelativePath, String targetSubFolder) throws IOException {
        if (sourceRelativePath == null || sourceRelativePath.isEmpty()) {
            return null;
        }
        Path sourceFile = getPrivateFilePath(sourceRelativePath);
        if (!Files.exists(sourceFile) || !Files.isRegularFile(sourceFile)) {
            return null;
        }

        Path targetDir = (targetSubFolder != null && !targetSubFolder.isEmpty())
                ? resolveUnder(this.privateStorageLocation, targetSubFolder)
                : this.privateStorageLocation;
        Files.createDirectories(targetDir);
        rejectAnySymlinkAlongPath(this.privateStorageLocation, targetDir);

        Path targetFile = targetDir.resolve(sourceFile.getFileName().toString()).normalize();
        if (!targetFile.startsWith(this.privateStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn đích không hợp lệ");
        }

        Files.copy(sourceFile, targetFile, StandardCopyOption.REPLACE_EXISTING);
        return this.privateStorageLocation.relativize(targetFile)
                .toString().replace("\\", "/");
    }

    public String movePrivateFile(String sourceRelativePath, String targetSubFolder) throws IOException {
        String copied = copyPrivateFile(sourceRelativePath, targetSubFolder);
        if (copied != null) {
            deletePrivateFile(sourceRelativePath);
        }
        return copied;
    }

    public boolean deletePrivateFile(String relativePath) {
        try {
            if (relativePath == null || relativePath.isEmpty()) {
                return false;
            }
            return Files.deleteIfExists(getPrivateFilePath(relativePath));
        } catch (ErrorHandler | IOException ex) {
            return false;
        }
    }

    public String replaceFile(MultipartFile newFile, String oldFilePath,
                              String subFolder) throws IOException {
        if (oldFilePath != null && !oldFilePath.isEmpty()) {
            deleteFile(oldFilePath);
        }
        return storeFileWithPrefix(newFile, subFolder);
    }

    // ============================================================
    // DELETE — PUBLIC STORAGE
    // ============================================================

    public boolean deleteFile(String filePath) {
        try {
            if (filePath == null || filePath.isEmpty()) {
                return false;
            }
            Path fileToDelete = resolveSafePath(filePath);
            return Files.deleteIfExists(fileToDelete);
        } catch (ErrorHandler | IOException ex) {
            return false;
        }
    }

    public boolean deleteFileSafely(String filePath) {
        if (isExternalUrl(filePath)) {
            return false;
        }
        return deleteFile(filePath);
    }

    public boolean deleteDirectory(String subFolder) {
        try {
            if (subFolder == null || subFolder.isEmpty()) {
                return false;
            }
            Path dirPath = resolveSafeDirectory(subFolder);

            // Bảo vệ: không cho xóa root
            if (dirPath.equals(this.fileStorageLocation)) {
                return false;
            }

            if (Files.exists(dirPath)) {
                try (Stream<Path> walkStream = Files.walk(dirPath)) {
                    walkStream.sorted(Comparator.reverseOrder())
                            .forEach(path -> {
                                try {
                                    Files.deleteIfExists(path);
                                } catch (IOException ignored) {
                                }
                            });
                }
                return true;
            }
            return false;
        } catch (ErrorHandler | IOException e) {
            return false;
        }
    }

    // ============================================================
    // DIRECTORY & QUERIES — PUBLIC STORAGE
    // ============================================================

    public Path createDirectory(String subFolder) throws IOException {
        Path dirPath = resolveSafeDirectory(subFolder);
        Path created = Files.createDirectories(dirPath);
        rejectAnySymlinkAlongPath(this.fileStorageLocation, created);
        return created;
    }

    public Path getFilePath(String relativePath) {
        return resolveSafePath(relativePath);
    }

    public Resource loadAsResource(String relativePath) {
        Path filePath = getFilePath(relativePath);
        return toReadableResource(filePath);
    }

    private Resource toReadableResource(Path filePath) {
        try {
            if (!Files.exists(filePath) || !Files.isRegularFile(filePath) || !Files.isReadable(filePath)) {
                throw new ErrorHandler(HttpStatus.NOT_FOUND, "File không tồn tại hoặc không thể đọc");
            }
            return new UrlResource(filePath.toUri());
        } catch (MalformedURLException e) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST, "Đường dẫn tài nguyên không hợp lệ");
        }
    }

    public boolean fileExists(String relativePath) {
        try {
            Path filePath = getFilePath(relativePath);
            return Files.exists(filePath) && Files.isRegularFile(filePath) && Files.isReadable(filePath);
        } catch (Exception e) {
            return false;
        }
    }

    public long getFileSize(String relativePath) throws IOException {
        Path filePath = getFilePath(relativePath);
        return Files.size(filePath);
    }

    public String getMimeType(String relativePath) {
        try {
            Path filePath = getFilePath(relativePath);
            String probed = Files.probeContentType(filePath);
            return probed != null ? probed : "application/octet-stream";
        } catch (IOException e) {
            return "application/octet-stream";
        }
    }

    // ============================================================
    // COPY / MOVE — PUBLIC STORAGE
    // ============================================================

    public String copyFile(String sourcePath, String targetFolder) throws IOException {
        if (sourcePath == null || sourcePath.isEmpty()) {
            return null;
        }

        Path sourceFile = resolveSafePath(sourcePath);
        if (!Files.exists(sourceFile) || !Files.isRegularFile(sourceFile)) {
            return null;
        }

        Path targetDir = resolveSafeDirectory(targetFolder);
        Files.createDirectories(targetDir);
        rejectAnySymlinkAlongPath(this.fileStorageLocation, targetDir);

        String fileName = sourceFile.getFileName().toString();
        Path targetFile = targetDir.resolve(fileName).normalize();

        if (!targetFile.startsWith(this.fileStorageLocation)) {
            throw new ErrorHandler(HttpStatus.BAD_REQUEST,
                    "Đường dẫn đích không hợp lệ");
        }

        Files.copy(sourceFile, targetFile, StandardCopyOption.REPLACE_EXISTING);

        return this.fileStorageLocation.relativize(targetFile)
                .toString().replace("\\", "/");
    }

    public String moveFile(String sourcePath, String targetFolder) throws IOException {
        String newPath = copyFile(sourcePath, targetFolder);
        if (newPath != null) {
            deleteFile(sourcePath);
        }
        return newPath;
    }

    // ============================================================
    // UTILITY
    // ============================================================

    public boolean isExternalUrl(String filePath) {
        return filePath != null
                && (filePath.startsWith("http://") || filePath.startsWith("https://"));
    }

    public String sanitizeFileName(String fileName) {
        if (fileName == null) return null;
        return fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    public String getFileExtension(String fileName) {
        if (fileName == null || !fileName.contains(".")) return "";
        return fileName.substring(fileName.lastIndexOf(".")).toLowerCase(Locale.ROOT);
    }

    public String generateUniqueFileName(String originalFileName) {
        String extension = getFileExtension(originalFileName);
        return UUID.randomUUID() + extension;
    }

    // ============================================================
    // SUB-FOLDER PATH HELPERS (server-generated — an toàn)
    // ============================================================

    public String getLessonResourcePath(Integer courseId, Integer lessonId) {
        return String.format("lessons/%d/%d", courseId, lessonId);
    }

    public String getCourseThumbnailPath() {
        return "courses/thumbnails";
    }

    public String getAvatarPath(Integer accountId) {
        return String.format("avatars/%d", accountId);
    }

    public String getCertificatePath(Integer lecturerProfileId) {
        return String.format("certificates/%d", lecturerProfileId);
    }

    public String getCourseResourcePath(Integer courseId) {
        return String.format("resources/%d", courseId);
    }

    public String getFileNameFromPath(String filePath) {
        if (filePath == null || filePath.isEmpty()) return null;
        String cleanPath = stripUploadsPrefix(filePath);
        Path fileName = Paths.get(cleanPath).getFileName();
        return fileName != null ? fileName.toString() : null;
    }

    public String getParentFolder(String filePath) {
        if (filePath == null || filePath.isEmpty()) return null;
        String cleanPath = stripUploadsPrefix(filePath);
        Path parent = Paths.get(cleanPath).getParent();
        return parent != null ? parent.toString().replace("\\", "/") : null;
    }
}