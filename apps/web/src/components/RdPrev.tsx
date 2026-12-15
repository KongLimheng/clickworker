import { inline } from '../legacy/inline';

export default function RdPrev() {
  return (
    <button
      type="button"
      id="rd-prev"
      className="rd-side"
      onClick={inline('rdGo(-1)')}
      aria-label="Previous similar applicant"
    >
      <i className="fa-solid fa-chevron-left" />
    </button>
  );
}
