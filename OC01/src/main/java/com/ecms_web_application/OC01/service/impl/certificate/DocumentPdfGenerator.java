package com.ecms_web_application.OC01.service.impl.certificate;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HashMap;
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
        // Ưu tiên font hệ thống hỗ trợ đầy đủ tiếng Việt Unicode trên Windows/Linux/macOS
        String[] candidatePaths = {
                "C:/Windows/Fonts/arial.ttf",
                "C:/Windows/Fonts/times.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
                "/System/Library/Fonts/Supplemental/Arial.ttf"
        };
        for (String path : candidatePaths) {
            File fontFile = new File(path);
            if (fontFile.exists() && fontFile.isFile()) {
                builder.useFont(fontFile, "DocUnicode");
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
        String certName = escapeXml(str(snapshot.get("certificateTypeName")));
        String issuerName = escapeXml(StringUtils.hasText(str(snapshot.get("issuerName")))
                ? str(snapshot.get("issuerName"))
                : "TRUNG TÂM ĐÀO TẠO NGOẠI NGỮ ECMS");

        String issuedDateStr = issuedAt != null ? issuedAt.format(DATE_FMT) : "";
        String expiresDateStr = expiresAt != null ? expiresAt.format(DATE_FMT) : "Vô thời hạn";

        StringBuilder scoreRows = new StringBuilder();
        if (scores != null && !scores.isEmpty()) {
            for (Map.Entry<String, Object> entry : scores.entrySet()) {
                if (entry.getValue() != null) {
                    scoreRows.append("<tr>")
                            .append("<td>").append(escapeXml(formatLabel(entry.getKey()))).append("</td>")
                            .append("<td class=\"val\">").append(escapeXml(String.valueOf(entry.getValue()))).append("</td>")
                            .append("</tr>");
                }
            }
        }

        String defaultCss = """
                @page { size: A4 landscape; margin: 14mm; }
                body {
                    font-family: 'DocUnicode', sans-serif;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .frame {
                    border: 4px double #1e3a8a;
                    padding: 24px 32px;
                    height: 168mm;
                    box-sizing: border-box;
                    position: relative;
                    background: #ffffff;
                }
                .header {
                    text-align: center;
                    border-bottom: 1px solid #cbd5e1;
                    padding-bottom: 10px;
                }
                .issuer {
                    font-size: 13pt;
                    font-weight: bold;
                    color: #1e3a8a;
                    letter-spacing: 1px;
                }
                .title {
                    font-size: 24pt;
                    font-weight: bold;
                    color: #b45309;
                    margin: 10px 0 4px 0;
                    letter-spacing: 1.5px;
                }
                .subtitle {
                    font-size: 12pt;
                    color: #475569;
                }
                .body-section {
                    text-align: center;
                    margin-top: 14px;
                }
                .recipient {
                    font-size: 20pt;
                    font-weight: bold;
                    color: #0f172a;
                    margin: 6px 0;
                    text-transform: uppercase;
                }
                .meta {
                    font-size: 10.5pt;
                    color: #334155;
                    margin: 4px 0;
                }
                .course-title {
                    font-size: 14pt;
                    font-weight: bold;
                    color: #1e3a8a;
                    margin: 8px 0;
                }
                .score-table {
                    width: 62%;
                    margin: 10px auto;
                    border-collapse: collapse;
                    font-size: 10pt;
                }
                .score-table th, .score-table td {
                    border: 1px solid #cbd5e1;
                    padding: 5px 10px;
                    text-align: left;
                }
                .score-table th {
                    background-color: #f1f5f9;
                    color: #1e3a8a;
                }
                .score-table td.val {
                    text-align: right;
                    font-weight: bold;
                }
                .footer {
                    position: absolute;
                    bottom: 20px;
                    left: 32px;
                    right: 32px;
                    width: calc(100% - 64px);
                }
                .footer-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .footer-table td {
                    vertical-align: bottom;
                    font-size: 9.5pt;
                    color: #475569;
                }
                .sign-box {
                    text-align: right;
                }
                .sign-title {
                    font-weight: bold;
                    color: #0f172a;
                    margin-bottom: 36px;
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

        String docHeading = isCert ? "CHỨNG CHỈ HOÀN THÀNH KHÓA HỌC" : "BẢNG ĐIỂM KẾT QUẢ HỌC TẬP";
        String certLine = (isCert && StringUtils.hasText(certName))
                ? "<div class=\"subtitle\">Chuẩn đầu ra: <strong>" + certName + "</strong></div>"
                : "";
        String cefrLine = StringUtils.hasText(cefrLevel)
                ? " | Trình độ CEFR: <strong>" + escapeXml(cefrLevel) + "</strong>"
                : "";
        String resultLine = StringUtils.hasText(overallResult)
                ? "Kết quả: <strong>" + escapeXml(overallResult) + "</strong>" + cefrLine
                : "";

        String scoreSection = scoreRows.length() > 0
                ? "<table class=\"score-table\"><thead><tr><th>Hạng mục / Kỹ năng</th><th style=\"text-align:right;\">Điểm số</th></tr></thead><tbody>"
                + scoreRows + "</tbody></table>"
                : "";

        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<!DOCTYPE html PUBLIC \"-//W3C//DTD XHTML 1.0 Strict//EN\" \"http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd\">\n"
                + "<html xmlns=\"http://www.w3.org/1999/xhtml\">\n"
                + "<head><meta charset=\"UTF-8\"/><style>" + appliedCss + "</style></head>\n"
                + "<body>\n"
                + "<div class=\"frame\">\n"
                + "  <div class=\"header\">\n"
                + "    <div class=\"issuer\">" + issuerName + "</div>\n"
                + "    <div class=\"title\">" + docHeading + "</div>\n"
                + "    " + certLine + "\n"
                + "  </div>\n"
                + "  <div class=\"body-section\">\n"
                + "    <div class=\"meta\">Chứng nhận học viên:</div>\n"
                + "    <div class=\"recipient\">" + studentName + "</div>\n"
                + "    <div class=\"meta\">Mã học viên: <strong>" + studentCode + "</strong>"
                + (StringUtils.hasText(dob) ? " — Ngày sinh: <strong>" + dob + "</strong>" : "") + "</div>\n"
                + "    <div class=\"meta\">Đã hoàn thành chương trình đào tạo:</div>\n"
                + "    <div class=\"course-title\">" + courseTitle + " (" + courseCode + ")</div>\n"
                + "    <div class=\"meta\">" + resultLine + "</div>\n"
                + "    " + scoreSection + "\n"
                + "  </div>\n"
                + "  <div class=\"footer\">\n"
                + "    <table class=\"footer-table\"><tr>\n"
                + "      <td style=\"width:110px;\"><img src=\"data:image/png;base64," + qrBase64 + "\" style=\"width:95px;height:95px;\" alt=\"QR\"/></td>\n"
                + "      <td>\n"
                + "        <div>Số hiệu văn bằng: <strong>" + escapeXml(documentNo) + "</strong></div>\n"
                + "        <div>Mã xác thực: <strong>" + escapeXml(verificationCode) + "</strong></div>\n"
                + "        <div>Ngày cấp: <strong>" + issuedDateStr + "</strong> — Hiệu lực: <strong>" + expiresDateStr + "</strong></div>\n"
                + "        <div>Tra cứu trực tuyến: " + escapeXml(verificationUrl) + "</div>\n"
                + "      </td>\n"
                + "      <td class=\"sign-box\">\n"
                + "        <div>Ngày " + issuedDateStr + "</div>\n"
                + "        <div class=\"sign-title\">GIÁM ĐỐC TRUNG TÂM</div>\n"
                + "        <div><em>(Đã ký và đóng dấu điện tử)</em></div>\n"
                + "      </td>\n"
                + "    </tr></table>\n"
                + "  </div>\n"
                + "</div>\n"
                + "</body></html>";
    }

    private String formatLabel(String key) {
        return switch (key) {
            case "certificateScore" -> "Điểm chứng chỉ";
            case "LISTENING", "listening" -> "Nghe (Listening)";
            case "READING", "reading" -> "Đọc (Reading)";
            case "SPEAKING", "speaking" -> "Nói (Speaking)";
            case "WRITING", "writing" -> "Viết (Writing)";
            case "TOTAL", "total" -> "Tổng điểm (Total)";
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
