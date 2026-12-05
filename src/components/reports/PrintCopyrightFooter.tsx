import { LICENSE_BRANDING } from '../../utils/licenseConfig';

export function PrintCopyrightFooter() {
  return (
    <footer className="avoid-break mt-4 pt-2 border-t border-black/25 text-center text-[8pt] text-black/80 bg-white select-none">
      {LICENSE_BRANDING.COPYRIGHT_TEXT}
    </footer>
  );
}
