package com.fraudgpt.backend.document;

import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class DocumentTextExtractorTests {

    private final DocumentTextExtractor extractor = new DocumentTextExtractor();

    @Test
    void extractsPlainText() throws Exception {
        String text = extractor.extract(
                "Document line one\nDocument line two".getBytes(StandardCharsets.UTF_8),
                "text/plain",
                "notes.txt");

        assertTrue(text.contains("Document line one"));
        assertTrue(text.contains("Document line two"));
    }

    @Test
    void extractsDocxParagraphText() throws Exception {
        byte[] bytes;
        try (XWPFDocument document = new XWPFDocument();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            XWPFParagraph paragraph = document.createParagraph();
            paragraph.createRun().setText("FraudGPT DOCX test");
            document.write(output);
            bytes = output.toByteArray();
        }

        String text = extractor.extract(
                bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "test.docx");

        assertTrue(text.contains("FraudGPT DOCX test"));
    }

    @Test
    void extractsPdfPageText() throws Exception {
        byte[] bytes;
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(25, 700);
                content.showText("FraudGPT PDF test");
                content.endText();
            }
            document.save(output);
            bytes = output.toByteArray();
        }

        String text = extractor.extract(bytes, "application/pdf", "test.pdf");

        assertTrue(text.contains("FraudGPT PDF test"));
    }

    @Test
    void limitsExtractedTextToTheConfiguredSafetyBound() {
        assertEquals(
                200000,
                extractor.limit("x".repeat(250000)).length());
    }
}
