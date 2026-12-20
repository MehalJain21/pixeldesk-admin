import type { HeatmapDay } from "@/types";

const LEVELS = [
  "bg-panel-2",
  "bg-neon/25",
  "bg-neon/50",
  "bg-neon/75",
  "bg-neon",
];

// 0 actions = level 0, 1 = level 1, 2-3 = level 2, 4-6 = level 3, 7+ = level 4
function levelFor(count: number): number {
  if (count === 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

interface HeatmapProps {
  data: HeatmapDay[];
}

export default function Heatmap({ data }: HeatmapProps) {
  if (data.length === 0) return null;

  const total = data.reduce((sum, day) => sum + day.count, 0);

  // The grid starts on Sunday, so we add empty cells before the first day
  const offset = new Date(`${data[0].date}T00:00:00Z`).getUTCDay();
  const empty: null[] = Array.from({ length: offset }, () => null);
  const cells: (HeatmapDay | null)[] = [...empty, ...data];

  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <div
          className="grid grid-flow-col gap-1"
          style={{
            gridTemplateRows: "repeat(7, 16px)",
            gridAutoColumns: "16px",
          }}
        >
          {cells.map((day, index) =>
            day ? (
              <div
                key={day.date}
                className={`border border-black/40 ${LEVELS[levelFor(day.count)]}`}
                title={`${day.date}: ${day.count} actions`}
              />
            ) : (
              <div key={`empty-${index}`} />
            )
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-muted">{total} actions in {data.length} days</p>
        <div className="flex items-center gap-1 text-muted">
          Less
          {LEVELS.map((level) => (
            <span key={level} className={`h-3 w-3 border border-black/40 ${level}`} />
          ))}
          More
        </div>
      </div>
    </div>
  );
}