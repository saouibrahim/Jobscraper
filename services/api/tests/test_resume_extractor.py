from io import BytesIO
import unittest

from app.resume_extractor import ResumeExtractionError, _scan_pdf, looks_like_resume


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


class ResumeClassificationTests(unittest.TestCase):
    def test_student_cv_without_work_experience_is_allowed(self) -> None:
        text = """
        SAMIRA KHAN
        samira.khan@example.com | +33 6 12 34 56 78 | linkedin.com/in/samirakhan

        PROFILE
        Cybersecurity student seeking a first internship in incident response.

        EDUCATION
        Bachelor of Computer Science, University of Paris, 2023 - 2026

        SKILLS
        Python, Linux, SQL, network security, communication

        PROJECTS
        - Built a home lab for log monitoring and threat detection.
        - Created a Python tool that checks suspicious URLs.

        LANGUAGES
        French, English, Arabic
        """

        self.assertTrue(looks_like_resume(text))

    def test_project_focused_early_career_cv_is_allowed(self) -> None:
        text = """
        ALEX MARTIN
        alex@example.com | github.com/alexmartin
        Junior software developer

        Education
        Diploma in Web Development, 2025

        Projects
        - React and TypeScript dashboard for a student association
        - Python API with SQL and Docker

        Skills
        JavaScript, TypeScript, React, Python, SQL, Docker

        Certifications
        AWS Cloud Practitioner, 2025
        """

        self.assertTrue(looks_like_resume(text))

    def test_multilingual_cv_sections_are_allowed(self) -> None:
        french_cv = """
        LEILA BENALI
        leila@example.fr | +33 7 11 22 33 44
        Profil
        Étudiante en analyse de données à la recherche d'un stage.
        Formation
        Master informatique, 2024 - 2026
        Compétences
        Python, SQL, Excel, analyse, communication
        Projets
        - Tableau de bord de données publiques
        - Étude statistique avec Python
        Langues
        Français, anglais, arabe
        """
        arabic_cv = """
        سارة أحمد
        sara@example.com | +971 50 123 4567
        نبذة
        طالبة أمن سيبراني تبحث عن تدريب أول.
        التعليم
        بكالوريوس علوم الحاسوب 2023 - 2026
        المهارات
        Python Linux SQL التواصل تحليل الشبكات
        المشاريع
        - مشروع مراقبة السجلات
        - أداة بسيطة لتحليل الروابط
        اللغات
        العربية الإنجليزية
        """

        self.assertTrue(looks_like_resume(french_cv))
        self.assertTrue(looks_like_resume(arabic_cv))

    def test_random_short_text_is_rejected(self) -> None:
        text = (
            "This is a general paragraph about finding a career and learning new things. "
            "It contains no structured candidate information, no contact details, and no document sections. "
            "It should not be accepted merely because it mentions a job."
        )

        self.assertFalse(looks_like_resume(text))

    def test_cover_letter_is_not_mistaken_for_cv(self) -> None:
        text = """
        Dear Hiring Manager,
        I am writing to apply for the software developer position. I enjoy Python and JavaScript
        and believe my enthusiasm would make me a strong candidate. I have followed your company
        for several years and would welcome the opportunity to discuss the role. Please contact me
        at applicant@example.com. Thank you for considering my application and I look forward to
        hearing from you soon.
        """

        self.assertFalse(looks_like_resume(text))


if __name__ == "__main__":
    unittest.main()
