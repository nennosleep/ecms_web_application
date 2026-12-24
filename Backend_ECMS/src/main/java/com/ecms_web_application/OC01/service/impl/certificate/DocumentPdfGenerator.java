package com.ecms_web_application.OC01.service.impl.certificate;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.openhtmltopdf.outputdevice.helper.BaseRendererBuilder;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
@Slf4j
public class DocumentPdfGenerator {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public byte[] generatePdf(
            String documentKind,
            String documentNo,
            String verificationCode,
            String verificationUrl,
            Map<String, Object> snapshotData,
            Map<String, Object> scores,
            String cefrLevel,
            String overallResult,
            LocalDateTime issuedAt,
            LocalDateTime expiresAt,
            String customHtml,
            String customCss
    ) {
        try {
            String qrBase64 = generateQrBase64(verificationUrl, 140, 140);
            String xhtml = buildXhtml(
                    documentKind, documentNo, verificationCode, verificationUrl,
                    qrBase64, snapshotData, scores, cefrLevel, overallResult,
                    issuedAt, expiresAt, customHtml, customCss
            );

            try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                PdfRendererBuilder builder = new PdfRendererBuilder();
                builder.useFastMode();
                registerSystemUnicodeFont(builder);
                builder.withHtmlContent(xhtml, null);
                builder.toStream(out);
                builder.run();
                return out.toByteArray();
            }
        } catch (Exception e) {
            log.error("[DocumentPdfGenerator] Render PDF thất bại cho documentNo={}: {}", documentNo, e.getMessage(), e);
            throw new RuntimeException("Không thể tạo file PDF văn bằng: " + e.getMessage(), e);
        }
    }

    private void registerSystemUnicodeFont(PdfRendererBuilder builder) {
        // Ưu tiên font Serif (Times New Roman) hỗ trợ đầy đủ tiếng Việt Unicode + Bold/Italic
        String[][] serifFonts = {
                {"C:/Windows/Fonts/times.ttf", "400", "NORMAL"},
                {"C:/Windows/Fonts/timesbd.ttf", "700", "NORMAL"},
                {"C:/Windows/Fonts/timesi.ttf", "400", "ITALIC"},
                {"C:/Windows/Fonts/timesbi.ttf", "700", "ITALIC"},
                {"/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "400", "NORMAL"},
                {"/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", "700", "NORMAL"},
                {"/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf", "400", "ITALIC"},
                {"/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf", "700", "ITALIC"},
                {"/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "400", "NORMAL"},
                {"/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "700", "NORMAL"},
                {"/System/Library/Fonts/Supplemental/Times New Roman.ttf", "400", "NORMAL"}
        };
        boolean registered = false;
        for (String[] entry : serifFonts) {
            File fontFile = new File(entry[0]);
            if (fontFile.exists() && fontFile.isFile()) {
                int weight = Integer.parseInt(entry[1]);
                BaseRendererBuilder.FontStyle style = "ITALIC".equals(entry[2])
                        ? BaseRendererBuilder.FontStyle.ITALIC
                        : BaseRendererBuilder.FontStyle.NORMAL;
                builder.useFont(fontFile, "DocSerif", weight, style, true);
                registered = true;
            }
        }
        if (registered) return;

        // Fallback sans-serif nếu hệ thống không có font Serif
        String[] fallbackPaths = {
                "C:/Windows/Fonts/arial.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/System/Library/Fonts/Supplemental/Arial.ttf"
        };
        for (String path : fallbackPaths) {
            File fontFile = new File(path);
            if (fontFile.exists() && fontFile.isFile()) {
                builder.useFont(fontFile, "DocSerif");
                return;
            }
        }
    }

    private String generateQrBase64(String content, int width, int height) throws Exception {
        Map<EncodeHintType, Object> hints = new HashMap<>();
        hints.put(EncodeHintType.MARGIN, 1);
        QRCodeWriter writer = new QRCodeWriter();
        BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height, hints);
        try (ByteArrayOutputStream pngOut = new ByteArrayOutputStream()) {
            MatrixToImageWriter.writeToStream(matrix, "PNG", pngOut);
            return Base64.getEncoder().encodeToString(pngOut.toByteArray());
        }
    }

    private String buildXhtml(
            String documentKind,
            String documentNo,
            String verificationCode,
            String verificationUrl,
            String qrBase64,
            Map<String, Object> snapshot,
            Map<String, Object> scores,
            String cefrLevel,
            String overallResult,
            LocalDateTime issuedAt,
            LocalDateTime expiresAt,
            String customHtml,
            String customCss
    ) {
        boolean isCert = "CERTIFICATE".equalsIgnoreCase(documentKind);
        String studentName = escapeXml(str(snapshot.get("studentName")));
        String studentCode = escapeXml(str(snapshot.get("studentCode")));
        String dob = escapeXml(str(snapshot.get("studentDob")));
        String courseTitle = escapeXml(str(snapshot.get("courseTitle")));
        String courseCode = escapeXml(str(snapshot.get("courseCode")));
        String courseTypeRaw = str(snapshot.get("courseType"));
        String deliveryMode = "ONLINE".equalsIgnoreCase(courseTypeRaw)
                ? "Học trực tuyến"
                : "Trực tiếp tại Trung tâm";
        String certName = escapeXml(str(snapshot.get("certificateTypeName")));
        String configuredIssuer = str(snapshot.get("issuerName"));
        if (!StringUtils.hasText(configuredIssuer)
                || configuredIssuer.equalsIgnoreCase("Bộ Giáo dục & Đào tạo / Đơn vị khảo thí được cấp phép")
                || configuredIssuer.equalsIgnoreCase("Bộ Giáo dục và Đào tạo / Đơn vị khảo thí được cấp phép")) {
            configuredIssuer = "TRUNG TÂM NGOẠI NGỮ & ĐÀO TẠO KỸ NĂNG QUỐC TẾ";
        }
        String issuerName = escapeXml(configuredIssuer);

        String issuedDateStr = issuedAt != null ? issuedAt.format(DATE_FMT) : "";
        String expiresDateStr = expiresAt != null ? expiresAt.format(DATE_FMT) : "Vô thời hạn";

        StringBuilder scoreChips = new StringBuilder();
        if (scores != null && !scores.isEmpty()) {
            List<Map.Entry<String, Object>> sortedEntries = scores.entrySet().stream()
                    .filter(e -> e.getValue() != null)
                    .sorted(Comparator.comparingInt(e -> scoreSortOrder(e.getKey())))
                    .toList();
            for (Map.Entry<String, Object> entry : sortedEntries) {
                scoreChips.append("<span class=\"score-chip\">")
                        .append(escapeXml(formatLabel(entry.getKey())))
                        .append(": <strong>").append(escapeXml(String.valueOf(entry.getValue())))
                        .append("</strong></span>");
            }
        }

        String defaultCss = """
                @page { size: A4 landscape; margin: 12mm; }
                body {
                    font-family: 'DocSerif', serif;
                    color: #0f172a;
                    margin: 0;
                    padding: 0;
                }
                .frame {
                    border: 6px double #1e3a8a;
                    padding: 20px 36px;
                    height: 172mm;
                    box-sizing: border-box;
                    position: relative;
                    background: #ffffff;
                }
                .header {
                    text-align: center;
                }
                .governing {
                    font-size: 9.5pt;
                    color: #334155;
                    letter-spacing: .5px;
                }
                .issuer {
                    font-size: 12.5pt;
                    font-weight: bold;
                    color: #1e3a8a;
                    letter-spacing: .4px;
                    margin-top: 2px;
                }
                .issuer-en {
                    font-size: 8.5pt;
                    color: #64748b;
                    letter-spacing: .6px;
                    margin-top: 2px;
                }
                .license {
                    font-size: 8.5pt;
                    font-style: italic;
                    color: #64748b;
                    margin-top: 2px;
                }
                .header-divider {
                    width: 68px;
                    height: 2px;
                    background-color: #1e3a8a;
                    margin: 8px auto 12px auto;
                }
                .title {
                    font-size: 20pt;
                    font-weight: bold;
                    color: #0f172a;
                    margin: 0 0 3px 0;
                    letter-spacing: .6px;
                }
                .subtitle {
                    font-size: 10pt;
                    color: #1e3a8a;
                    letter-spacing: 1.8px;
                    font-weight: normal;
                }
                .body-section {
                    text-align: center;
                    margin-top: 14px;
                }
                .certify-label {
                    font-size: 10.5pt;
                    font-style: italic;
                    color: #475569;
                    margin: 4px 0;
                }
                .recipient {
                    font-size: 22pt;
                    font-weight: bold;
                    color: #0f172a;
                    margin: 6px 0 4px 0;
                    text-transform: uppercase;
                }
                .meta {
                    font-size: 10pt;
                    color: #475569;
                    margin: 4px 0;
                }
                .course-title {
                    font-size: 13.5pt;
                    font-weight: bold;
                    color: #0f172a;
                    margin: 6px 0 4px 0;
                }
                .result-line {
                    font-size: 10.5pt;
                    color: #1e293b;
                    margin: 8px 0 6px 0;
                }
                .score-box {
                    margin: 8px auto 0 auto;
                    text-align: center;
                }
                .score-chip {
                    display: inline-block;
                    border: 1px solid #cbd5e1;
                    background: #f8fafc;
                    border-radius: 4px;
                    padding: 3px 9px;
                    margin: 2px 4px;
                    font-size: 9pt;
                    color: #334155;
                }
                .score-note {
                    font-size: 9.5pt;
                    color: #64748b;
                    font-style: italic;
                    margin-top: 8px;
                }
                .rule {
                    border-top: 1px dashed #cbd5e1;
                    margin-top: 18px;
                }
                .footer {
                    position: absolute;
                    bottom: 20px;
                    left: 36px;
                    right: 36px;
                    width: calc(100% - 72px);
                }
                .footer-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .footer-table td {
                    vertical-align: bottom;
                    font-size: 9.5pt;
                    color: #334155;
                }
                .verify-meta {
                    line-height: 1.55;
                }
                .sign-box {
                    text-align: center;
                    width: 240px;
                }
                .sign-title {
                    font-weight: bold;
                    font-size: 10pt;
                    color: #0f172a;
                }
                .sign-en {
                    font-size: 8pt;
                    color: #64748b;
                    margin-top: 1px;
                }
                .sign-hint {
                    font-size: 8.5pt;
                    font-style: italic;
                    color: #94a3b8;
                    margin-top: 16px;
                }
                .sign-name {
                    font-weight: bold;
                    font-size: 10.5pt;
                    color: #0f172a;
                    margin-top: 14px;
                }
                """;

        String appliedCss = StringUtils.hasText(customCss) ? customCss : defaultCss;

        if (StringUtils.hasText(customHtml)) {
            String renderedBody = customHtml
                    .replace("{{documentNo}}", escapeXml(documentNo))
                    .replace("{{studentName}}", studentName)
                    .replace("{{studentCode}}", studentCode)
                    .replace("{{studentDob}}", dob)
                    .replace("{{courseTitle}}", courseTitle)
                    .replace("{{courseCode}}", courseCode)
                    .replace("{{certificateTypeName}}", certName)
                    .replace("{{issuerName}}", issuerName)
                    .replace("{{cefrLevel}}", escapeXml(str(cefrLevel)))
                    .replace("{{overallResult}}", escapeXml(str(overallResult)))
                    .replace("{{issuedAt}}", issuedDateStr)
                    .replace("{{expiresAt}}", expiresDateStr)
                    .replace("{{verificationCode}}", escapeXml(verificationCode))
                    .replace("{{verificationUrl}}", escapeXml(verificationUrl))
                    .replace("{{qrBase64}}", qrBase64);

            return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                    + "<!DOCTYPE html PUBLIC \"-//W3C//DTD XHTML 1.0 Strict//EN\" \"http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd\">\n"
                    + "<html xmlns=\"http://www.w3.org/1999/xhtml\"><head><meta charset=\"UTF-8\"/><style>"
                    + appliedCss + "</style></head><body>" + renderedBody + "</body></html>";
        }

        String docHeading = isCert
                ? (StringUtils.hasText(certName) ? certName.toUpperCase(Locale.ROOT) : "CHỨNG CHỈ HOÀN THÀNH KHÓA HỌC")
                : "BẢNG ĐIỂM KẾT QUẢ HỌC TẬP";
        String certLine = isCert ? "<div class=\"subtitle\">CERTIFICATE OF ENGLISH PROFICIENCY</div>" : "";
        String cefrLine = StringUtils.hasText(cefrLevel)
                ? " | Trình độ CEFR: <strong>" + escapeXml(cefrLevel) + "</strong>"
                : "";
        String resultLine = StringUtils.hasText(overallResult)
                ? "Kết quả: <strong>" + escapeXml(overallResult) + "</strong>" + cefrLine
                : "";

        String scoreSection = scoreChips.length() > 0
                ? "<div class=\"score-box\">" + scoreChips + "</div>"
                : "<div class=\"score-note\">Chưa cập nhật bảng điểm chi tiết</div>";

        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<!DOCTYPE html PUBLIC \"-//W3C//DTD XHTML 1.0 Strict//EN\" \"http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd\">\n"
                + "<html xmlns=\"http://www.w3.org/1999/xhtml\">\n"
                + "<head><meta charset=\"UTF-8\"/><style>" + appliedCss + "</style></head>\n"
                + "<body>\n"
                + "<div class=\"frame\">\n"
                + "  <div class=\"header\">\n"
                + "    <div class=\"governing\">SỞ GIÁO DỤC VÀ ĐÀO TẠO TP. HỒ CHÍ MINH</div>\n"
                + "    <div class=\"issuer\">" + issuerName + "</div>\n"
                + "    <div class=\"issuer-en\">INTERNATIONAL LANGUAGE &amp; SKILLS TRAINING CENTER</div>\n"
                + "    <div class=\"license\">GPĐK: 128/QĐ-SGDĐT</div>\n"
                + "    <div class=\"header-divider\"></div>\n"
                + "    <div class=\"title\">" + docHeading + "</div>\n"
                + "    " + certLine + "\n"
                + "  </div>\n"
                + "  <div class=\"body-section\">\n"
                + "    <div class=\"certify-label\">Chứng nhận học viên:</div>\n"
                + "    <div class=\"recipient\">" + studentName + "</div>\n"
                + "    <div class=\"meta\">Mã học viên: <strong>" + studentCode + "</strong>"
                + (StringUtils.hasText(dob) ? " • Ngày sinh: <strong>" + dob + "</strong>" : "") + "</div>\n"
                + "    <div class=\"meta\" style=\"margin-top: 8px;\">Đã hoàn thành chương trình đào tạo khóa học:</div>\n"
                + "    <div class=\"course-title\">“" + courseTitle + "”</div>\n"
                + "    <div class=\"meta\">Mã khóa học: <strong>" + courseCode + "</strong> • Hình thức đào tạo: <strong>" + deliveryMode + "</strong></div>\n"
                + "    <div class=\"result-line\">" + resultLine + "</div>\n"
                + "    " + scoreSection + "\n"
                + "    <div class=\"rule\"></div>\n"
                + "  </div>\n"
                + "  <div class=\"footer\">\n"
                + "    <table class=\"footer-table\"><tr>\n"
                + "      <td class=\"verify-meta\">\n"
                + "        <div>Số hiệu văn bằng: <strong>" + escapeXml(documentNo) + "</strong></div>\n"
                + "        <div>Ngày cấp: <strong>" + issuedDateStr + "</strong></div>\n"
                + "      </td>\n"
                + "      <td class=\"sign-box\">\n"
                + "        <div class=\"sign-title\">GIÁM ĐỐC TRUNG TÂM</div>\n"
                + "        <div class=\"sign-en\">CENTER DIRECTOR</div>\n"
                + "        <div class=\"sign-hint\">(Ký tên &amp; Đóng dấu)</div>\n"
                + "        <div class=\"sign-name\">ThS. NGUYỄN VĂN AN</div>\n"
                + "      </td>\n"
                + "    </tr></table>\n"
                + "  </div>\n"
                + "</div>\n"
                + "</body></html>";
    }

    private int scoreSortOrder(String key) {
        if (key == null) return 99;
        return switch (key.trim().toLowerCase(Locale.ROOT)) {
            case "listening" -> 1;
            case "reading" -> 2;
            case "writing" -> 3;
            case "speaking" -> 4;
            case "overall", "total", "certificatescore" -> 5;
            default -> 10;
        };
    }

    private String formatLabel(String key) {
        if (key == null) return "";
        return switch (key.trim().toLowerCase(Locale.ROOT)) {
            case "listening" -> "Listening";
            case "reading" -> "Reading";
            case "writing" -> "Writing";
            case "speaking" -> "Speaking";
            case "overall" -> "Overall";
            case "total" -> "Total";
            case "certificatescore" -> "Overall";
            default -> key;
        };
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private String escapeXml(String input) {
        if (input == null) return "";
        return input.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }
}
