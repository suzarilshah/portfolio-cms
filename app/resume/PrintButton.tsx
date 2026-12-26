'use client';

/** Opens the print window. "Save as PDF" is a destination in every browser's one. */
export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-slate-900 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      Save as PDF
    </button>
  );
}
