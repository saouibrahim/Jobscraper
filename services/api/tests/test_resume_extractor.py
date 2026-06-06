from io import BytesIO
import unittest

from app.resume_extractor import ResumeExtractionError, _scan_pdf


class ResumePdfSafetyTests(unittest.TestCase):
    def _pdf_bytes(self, configure=None) -> bytes:
        try:
            from pypdf import PdfWriter
        except ModuleNotFoundError as error:
            self.skipTest(f"PDF tests need pypdf installed: {error.name}")

        writer = PdfWriter()
        writer.add_blank_page(width=612, height=792)
        if configure:
            configure(writer)
        output = BytesIO()
        writer.write(output)
        return output.getvalue()

    def test_benign_pdf_text_with_short_tokens_is_allowed(self) -> None:
        content = self._pdf_bytes(
            lambda writer: writer.add_metadata(
                {"/Subject": "JavaScript experience and references to /JS and /AA in plain resume text"}
            )
        )

        _scan_pdf(content)

    def test_javascript_open_action_is_rejected(self) -> None:
        def add_action(writer) -> None:
            from pypdf.generic import DictionaryObject, NameObject, TextStringObject

            writer._root_object.update(
                {
                    NameObject("/OpenAction"): DictionaryObject(
                        {
                            NameObject("/S"): NameObject("/JavaScript"),
                            NameObject("/JS"): TextStringObject("app.alert('x')"),
                        }
                    )
                }
            )

        with self.assertRaises(ResumeExtractionError):
            _scan_pdf(self._pdf_bytes(add_action))

    def test_embedded_attachment_without_executable_action_is_allowed(self) -> None:
        def add_safe_attachment(writer) -> None:
            writer.add_attachment("canva-design-metadata.txt", b"Harmless export metadata")

        _scan_pdf(self._pdf_bytes(add_safe_attachment))


if __name__ == "__main__":
    unittest.main()
