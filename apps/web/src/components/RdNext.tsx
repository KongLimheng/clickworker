import { inline } from '../legacy/inline';

export default function RdNext() {
  return (
    <button
      type="button"
      id="rd-next"
      className="rd-side"
      onClick={inline('rdGo(1)')}
      aria-label="Next similar applicant"
    >
      <i className="fa-solid fa-chevron-right" />
    </button>
  );
}
