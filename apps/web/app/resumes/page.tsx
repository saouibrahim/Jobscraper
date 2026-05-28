import { AppFrame } from "@/components/app-frame";
import { ResumeStudio } from "@/components/resume-studio";

export default function ResumesPage() {
  return (
    <AppFrame title="CV Studio" eyebrow="AI resume analysis">
      <ResumeStudio />
    </AppFrame>
  );
}
