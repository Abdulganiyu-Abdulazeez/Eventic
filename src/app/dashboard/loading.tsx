import "@/components/motion/motion.css";
import "@/components/dashboard/dashboard.css";

const Ghost = ({ className }: { className: string }) => (
  <div className={`mk-skel ${className}`} data-state="wait">
    <div className="mk-skel-ghost" />
  </div>
);

/** Holds the shape of the dashboard while the server checks events and payments. */
export default function DashboardLoading() {
  return (
    <div
      className="ui-deep min-h-dvh p-5 lg:p-8"
      style={
        {
          "--ui-bg": "#3b1509",
          "--ui-deep": "#1f0b04",
          "--ui-ink": "#f7f1e8",
          "--ui-accent": "#d0ad5b",
        } as React.CSSProperties
      }
      role="status"
      aria-label="Loading your dashboard"
    >
      <div className="grid gap-4 md:grid-cols-12">
        <Ghost className="h-[430px] rounded-[34px] md:col-span-8" />
        <Ghost className="h-[430px] rounded-[34px] md:col-span-4" />
        <Ghost className="h-40 rounded-[28px] md:col-span-5" />
        <Ghost className="h-40 rounded-[28px] md:col-span-3" />
        <Ghost className="h-40 rounded-[28px] md:col-span-4" />
      </div>
    </div>
  );
}
