import { useEffect, useMemo, useRef, useState } from "react";

interface Props {
  pngBase64: string;
  width: number;
  height: number;
  onPick: (x: number, y: number, w: number, h: number) => void;
  onCancel: () => void;
}

export default function RegionSelector({ pngBase64, width, height, onPick, onCancel }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<null | { x: number; y: number; w: number; h: number; live: boolean }>(
    null
  );

  const fitScale = useMemo(() => {
    const maxW = window.innerWidth - 40;
    const maxH = window.innerHeight - 160;
    return Math.min(1, maxW / width, maxH / height);
  }, [width, height]);

  const displayW = Math.round(width * fitScale);
  const displayH = Math.round(height * fitScale);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
      if (e.key === "Enter" && drag && !drag.live) confirmPick();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag]);

  function localPos(clientX: number, clientY: number) {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  function onDown(e: React.MouseEvent) {
    const p = localPos(e.clientX, e.clientY);
    setDrag({ x: p.x, y: p.y, w: 0, h: 0, live: true });
  }

  function onMove(e: React.MouseEvent) {
    if (!drag?.live) return;
    const p = localPos(e.clientX, e.clientY);
    setDrag({ ...drag, w: p.x - drag.x, h: p.y - drag.y });
  }

  function onUp() {
    if (!drag) return;
    setDrag({ ...drag, live: false });
  }

  function confirmPick() {
    if (!drag) return;
    const x = Math.round((drag.w < 0 ? drag.x + drag.w : drag.x) / fitScale);
    const y = Math.round((drag.h < 0 ? drag.y + drag.h : drag.y) / fitScale);
    const w = Math.round(Math.abs(drag.w) / fitScale);
    const h = Math.round(Math.abs(drag.h) / fitScale);
    if (w < 4 || h < 4) return;
    onPick(x, y, w, h);
  }

  const rect = drag
    ? {
        left: drag.w < 0 ? drag.x + drag.w : drag.x,
        top: drag.h < 0 ? drag.y + drag.h : drag.y,
        width: Math.abs(drag.w),
        height: Math.abs(drag.h),
      }
    : null;

  return (
    <div
      ref={wrapRef}
      style={{
        position: "relative",
        width: displayW,
        height: displayH,
        cursor: "crosshair",
        userSelect: "none",
        boxShadow: "0 4px 24px rgba(0,0,0,0.5)",
      }}
      onMouseDown={onDown}
      onMouseMove={onMove}
      onMouseUp={onUp}
    >
      <img
        src={`data:image/png;base64,${pngBase64}`}
        width={displayW}
        height={displayH}
        draggable={false}
        style={{ display: "block", filter: "brightness(0.55)" }}
      />
      {rect && (
        <div
          style={{
            position: "absolute",
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            border: "2px solid var(--accent)",
            backgroundImage: `url(data:image/png;base64,${pngBase64})`,
            backgroundSize: `${displayW}px ${displayH}px`,
            backgroundPosition: `-${rect.left}px -${rect.top}px`,
            boxShadow: "0 0 0 1px rgba(0,0,0,0.4)",
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          bottom: 12,
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(0,0,0,0.8)",
          color: "white",
          padding: "8px 16px",
          borderRadius: 8,
          display: "flex",
          gap: 8,
          alignItems: "center",
          fontSize: 13,
        }}
      >
        Drag to select region · <kbd>Enter</kbd> to confirm · <kbd>Esc</kbd> to cancel
        {drag && !drag.live && (
          <button className="primary" onClick={confirmPick} style={{ marginLeft: 8 }}>
            Use region
          </button>
        )}
      </div>
    </div>
  );
}
