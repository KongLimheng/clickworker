import { inline } from '../legacy/inline';

export default function CompanyLogoInput() {
  return (
    <input
      type="file"
      id="company-logo-input"
      accept="image/png,image/jpeg,image/webp,image/svg+xml"
      className="hidden"
      onChange={inline('onCompanyLogoFile(this)')}
    />
  );
}
