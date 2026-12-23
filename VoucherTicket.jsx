import React from "react";
import {
  describeVoucher,
  getTierKey,
  TIER_META,
  formatShortDate,
  formatSource,
  generateBarcodeBars,
  getSerialCode,
  isVoucherExpired,
  isTimedVoucher,
} from "./voucherMeta";

export function BarcodeSVG({ serial, height = 44 }) {
  const { bars, width } = generateBarcodeBars(serial);
  return (
    <svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ display: "block", maxWidth: "248px" }}
    >
      {bars.map((b, i) => (
        <rect
          key={i}
          x={b.x}
          y={0}
          width={b.w}
          height={height}
          rx={0.5}
          fill="rgba(244, 241, 234, 0.88)"
        />
      ))}
    </svg>
  );
}

/**
 * Dynamic top banner tailored to the voucher reward type.
 * Uses wide bold Unbounded typography and Xavero's graphite / champagne gold palette.
 */
export function TicketBanner({ voucher, info, tier }) {
  const isLongHeadline = String(info.bannerHeadline || "").length > 6;

  return (
    <div className={`xv-ticket-banner ${tier}`}>
      <div className="xv-banner-ring" />

      <div className="xv-banner-top-row">
        {info.bannerVariant === "stock" ? (
          <span className="xv-stock-badge">
            <span
              className="xv-stock-dot"
              style={{ background: info.stockColor || "#f0dfad" }}
            />
            {info.symbol}
          </span>
        ) : (
          <span className="xv-banner-kicker">{info.bannerKicker}</span>
        )}
        <span className="xv-banner-tier-chip">{TIER_META[tier].label}</span>
      </div>

      {info.bannerVariant === "card" && (
        <div className="xv-banner-card-visual" aria-hidden="true">
          <div className="xv-banner-card-chip" />
          <div className="xv-banner-card-brand">XAVERO</div>
        </div>
      )}

      <div className="xv-banner-center">
        <div className={`xv-banner-headline${isLongHeadline ? " compact" : ""}`}>
          {info.bannerHeadline}
        </div>
        <div className="xv-banner-sub">{info.bannerSub}</div>
      </div>
    </div>
  );
}

/**
 * Compact horizontal ticket preview used in the "My Vouchers" tab list.
 */
export function VoucherTicketMini({ voucher, nowMs, onSelect }) {
  const info = describeVoucher(voucher);
  const tier = getTierKey(voucher);
  const expired = isVoucherExpired(voucher, nowMs);
  const isActive = voucher.status === "active" && !expired;
  const timed = isTimedVoucher(voucher);

  return (
    <div
      className={`xv-ticket-mini${expired ? " expired" : ""}`}
      onClick={() => onSelect?.(voucher)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSelect?.(voucher);
      }}
    >
      <div className={`xv-ticket-mini-banner ${tier}`}>
        <div className="xv-mini-headline">{info.bannerHeadline}</div>
        <div className="xv-mini-sub">{TIER_META[tier].short}</div>
      </div>

      <div className="xv-ticket-mini-perf" aria-hidden="true" />

      <div className="xv-ticket-mini-body">
        <div className="xv-mini-top">
          <span className="xv-mini-cat">{info.category}</span>
          <span className={`xv-mini-status${isActive ? " active" : ""}`}>
            {expired ? "Expired" : isActive ? "Active" : timed ? "Ready" : "Claim"}
          </span>
        </div>

        <div className="xv-mini-title">{info.title}</div>

        <div className="xv-mini-foot">
          <span className="xv-mini-tier">{TIER_META[tier].label}</span>
          <span>
            {voucher.expiresAt ? "Exp " + formatShortDate(voucher.expiresAt) : formatSource(voucher.source)}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Upper body of the full hero ticket (banner + title + perforation + 2x2 info grid).
 * Paired with the detachable barcode/swipe stub in VoucherActivateOverlay.
 */
export function VoucherTicketBody({ voucher, standalone = false }) {
  const info = describeVoucher(voucher);
  const tier = getTierKey(voucher);
  const serial = getSerialCode(voucher);
  const statusLabel =
    voucher.status === "active" ? "Active" : "Ready";

  return (
    <div className={`xv-ticket-paper${standalone ? " standalone" : ""}`}>
      <TicketBanner voucher={voucher} info={info} tier={tier} />

      <div className="xv-ticket-title-row">
        <h3 className="xv-ticket-title">{info.title}</h3>
        <p className="xv-ticket-desc">{info.shortDesc}</p>
      </div>

      <div className="xv-perf-divider" aria-hidden="true">
        <div className="xv-perf-line" />
      </div>

      <div className="xv-info-grid">
        <div className="xv-info-cell">
          <span className="xv-info-lbl">Value</span>
          <span className="xv-info-val">{info.valueLabel}</span>
        </div>
        <div className="xv-info-cell right">
          <span className="xv-info-lbl">Expires</span>
          <span className="xv-info-val">{formatShortDate(voucher.expiresAt)}</span>
        </div>
        <div className="xv-info-cell">
          <span className="xv-info-lbl">Source</span>
          <span className="xv-info-val">{formatSource(voucher.source)}</span>
        </div>
        <div className="xv-info-cell right">
          <span className="xv-info-lbl">Status</span>
          <span className="xv-info-val">{statusLabel}</span>
        </div>
      </div>

      {standalone && (
        <>
          <div className="xv-perf-divider" style={{ marginTop: 10 }} aria-hidden="true">
            <div className="xv-perf-line" />
          </div>
          <div className="xv-barcode-wrap" style={{ marginBottom: 4, marginTop: 4 }}>
            <span className="xv-serial-text">{serial}</span>
            <BarcodeSVG serial={serial} height={36} />
          </div>
        </>
      )}
    </div>
  );
}
