import { inline } from '../legacy/inline';

export default function ResumeImportInput() {
  return (
    <input
      type="file"
      id="resume-import-input"
      multiple
      accept=".pdf,.docx,.txt,.md"
      className="hidden"
      onChange={inline('importResumeFiles(this)')}
    />
  );
}
