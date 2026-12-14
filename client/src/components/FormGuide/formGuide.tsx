import { toast } from "sonner";

type MistakeValue = string | string[] | null | undefined;

export type MistakeMap = Record<string, MistakeValue>;

export const mistakeItems = (errors: object) =>
  Object.entries(errors as MistakeMap).flatMap(([field, value]) => {
    const message = Array.isArray(value) ? value.find(Boolean) : value;
    return message ? [{ field, message: String(message) }] : [];
  });

export const guideFormMistakes = (
  errors: object,
  options?: { order?: string[]; scrollTo?: string },
) => {
  const order = options?.order ?? [];
  const items = mistakeItems(errors);
  if (order.length > 0) {
    items.sort((left, right) => {
      const leftIndex = order.indexOf(left.field);
      const rightIndex = order.indexOf(right.field);
      return (leftIndex === -1 ? order.length : leftIndex) - (rightIndex === -1 ? order.length : rightIndex);
    });
  }

  const first = items[0];
  if (!first) return;
  const scrollField = options?.scrollTo ?? first.field;

  toast.error(
    items.length === 1
      ? first.message
      : `The form still needs ${items.length} items. Start with: ${first.message}`,
  );

  window.setTimeout(() => {
    const field = window.CSS?.escape ? window.CSS.escape(scrollField) : scrollField;
    const target = document.querySelector(
      `[data-field="${field}"], [name="${field}"]`,
    );
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target instanceof HTMLElement) {
      const control = target.matches("input, select, textarea")
        ? target
        : target.querySelector("input, select, textarea");
      if (control instanceof HTMLElement) control.focus({ preventScroll: true });
    }
  }, 60);
};

export const FormMistakeSummary = ({ errors }: { errors: object }) => {
  const items = mistakeItems(errors);
  if (items.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
    >
      <p className="font-semibold">
        {items.length === 1
          ? "Fix this before you continue."
          : `Fix these ${items.length} items before you continue.`}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={`${item.field}-${item.message}`}>{item.message}</li>
        ))}
      </ul>
    </div>
  );
};
