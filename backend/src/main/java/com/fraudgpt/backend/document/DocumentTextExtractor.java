package com.fraudgpt.backend.document;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.openxml4j.opc.OPCPackage;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.openxml4j.exceptions.InvalidFormatException;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@Component
public class DocumentTextExtractor {

    String extract(byte[] bytes, String mediaType, String originalName)
            throws IOException, InvalidFormatException {
        if (mediaType.equals("application/pdf")
                || originalName.toLowerCase().endsWith(".pdf")) {
            try (PDDocument document = Loader.loadPDF(bytes)) {
                return limit(new PDFTextStripper().getText(document));
            }
        }
        if (mediaType.equals(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
                || originalName.toLowerCase().endsWith(".docx")) {
            List<String> sections = new ArrayList<>();
            try (OPCPackage opc = OPCPackage.open(new ByteArrayInputStream(bytes));
                 XWPFDocument document = new XWPFDocument(opc)) {
                for (XWPFParagraph paragraph : document.getParagraphs()) {
                    if (!paragraph.getText().isBlank()) {
                        sections.add(paragraph.getText());
                    }
                }
                for (XWPFTable table : document.getTables()) {
                    for (XWPFTableRow row : table.getRows()) {
                        List<String> cells = new ArrayList<>();
                        for (XWPFTableCell cell : row.getTableCells()) {
                            String value = cell.getText();
                            if (!value.isBlank()) cells.add(value);
                        }
                        if (!cells.isEmpty()) sections.add(String.join(" | ", cells));
                    }
                }
            }
            return limit(String.join("\n", sections));
        }
        if (mediaType.startsWith("text/")
                || originalName.toLowerCase().endsWith(".txt")) {
            return limit(new String(bytes, detectCharset(bytes)).strip());
        }
        throw new IllegalArgumentException("Unsupported document format");
    }

    String limit(String text) {
        if (text == null) return "";
        String normalized = text.replace('\u0000', ' ').strip();
        return normalized.length() <= 200000
                ? normalized
                : normalized.substring(0, 200000);
    }

    private Charset detectCharset(byte[] bytes) {
        if (bytes.length >= 3
                && (bytes[0] & 0xff) == 0xef
                && (bytes[1] & 0xff) == 0xbb
                && (bytes[2] & 0xff) == 0xbf) {
            return StandardCharsets.UTF_8;
        }
        if (bytes.length >= 2
                && (bytes[0] & 0xff) == 0xff
                && (bytes[1] & 0xff) == 0xfe) {
            return Charset.forName("UTF-16");
        }
        if (bytes.length >= 2
                && (bytes[0] & 0xff) == 0xfe
                && (bytes[1] & 0xff) == 0xff) {
            return Charset.forName("UTF-16");
        }
        return StandardCharsets.UTF_8;
    }
}
