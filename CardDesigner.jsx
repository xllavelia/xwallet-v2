import { useState } from "react";
import { AccountArt, BASE_DESIGNS } from "./bankCardVisuals";
import { Icon } from "./icons";

const CUSTOM_PRICE = 50;
const TABS = [["basic", "Basic"], ["battlepass", "Battle Pass"], ["cases", "Cases"], ["lavx", "LAVX"]];

function eligibleCustom(item) {
  return !item.adminOnly && ((item.source === "battlepass" && item.track === "free") || (item.source === "shop" && Number(item.price) <= CUSTOM_PRICE));
}

function sourceText(item) {
  if (item.source === "shop") return item.price + " LAVX";
  if (item.source === "battlepass") return (item.track === "pass" ? "Premium" : "Free") + " · Lv " + item.level;
  if (item.source === "case") return "Case exclusive";
  return "Exclusive";
}

export async function prepareCardImage(file) {
  if (!(/image\/(jpeg|png|webp)$/.test(file.type))) throw new Error("Choose a JPG, PNG or WebP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.68, 0.55, 0.42]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if ((url.length - 23) * 3 / 4 <= 150 * 1024) return url;
    }
    throw new Error("This image is too detailed. Please choose another one.");
  } finally {
    bitmap.close();
  }
}

function DesignTile({ design, name, meta, selected, locked, disabled, onPick, owner, opened }) {
  return (
    <button
      type="button"
      className={"xcd-tile" + (selected ? " is-selected" : "") + (locked ? " is-locked" : "")}
      onClick={onPick}
      disabled={disabled}
      aria-pressed={selected}
      title={name + (meta ? " · " + meta : "")}
    >
      <span className="xcd-tile-art">
        <AccountArt {...design} owner={owner} opened={opened} className="xcd-art" />
        {selected && <span className="xcd-tile-badge" aria-hidden="true"><Icon name="check" /></span>}
        {locked && !selected && (
          <span className="xcd-tile-lock" aria-hidden="true">
            <Icon name="lock" />
          </span>
        )}
      </span>
      <span className="xcd-tile-caption">
        <b>{name}</b>
        {meta && meta !== "Included" && meta !== "Owned" && <small>{meta}</small>}
      </span>
    </button>
  );
}

function DesignSheet({ catalog, isAdmin, value, onPick, onBuy, onCustom, busy, busyId, owner, opened }) {
  const [tab, setTab] = useState("basic");
  const [draft, setDraft] = useState(null);
  const [hint, setHint] = useState("");
  const source = tab === "battlepass" ? "battlepass" : tab === "cases" ? "case" : "shop";
  const items = catalog.filter(item => item.source === source || (tab === "lavx" && item.adminOnly));

  function pick(item) {
    // (функция pick оставлена как есть, если она была)
  }

  const currentIsBasic = !value?.designKey && !value?.custom;
  const activeKey = draft
    ? draft.designKey || ""
    : currentIsBasic
      ? ""
      : value?.designKey || "";
  const activeId = draft
    ? draft.designId ?? 0
    : currentIsBasic
      ? value?.designId || 0
      : null;

  const previewDesign = draft
    ? draft.item
      ? { designKey: draft.item.id }
      : { designId: draft.designId }
    : value?.custom
      ? { custom: value.custom }
      : value?.designKey
        ? { designKey: value.designKey }
        : { designId: value?.designId || 0 };

  function selectBasic(item) {
    setHint("");
    setDraft({ type: "basic", designId: item.id });
  }

  function selectCatalog(item) {
    setHint("");
    setDraft({ type: "catalog", designKey: item.id, item });
    if (!item.owned && !(item.adminOnly && isAdmin) && item.source !== "shop") {
      setHint(item.name + ": " + (item.source === "battlepass" ? "Reach level " + item.level + " on the " + (item.track === "pass" ? "premium" : "free") + " Battle Pass track." : "Unlock this design from a case."));
    }
  }

  function handleApply() {
    if (!draft) return;
    if (draft.type === "basic") {
      onPick({ designId: draft.designId });
      return;
    }
    const item = draft.item;
    if (item.owned || (item.adminOnly && isAdmin)) onPick({ designKey: item.id });
    else if (item.source === "shop") onBuy(item);
    else setHint(item.name + ": " + (item.source === "battlepass" ? "Reach level " + item.level + " on the " + (item.track === "pass" ? "premium" : "free") + " Battle Pass track." : "Unlock this design from a case."));
  }

  const draftItem = draft?.type === "catalog" ? draft.item : null;
  const canApply = Boolean(draft) && (
    draft.type === "basic" ||
    draftItem.owned ||
    (draftItem.adminOnly && isAdmin) ||
    draftItem.source === "shop"
  );

  const applyLabel = busy
    ? (busyId ? "Unlocking…" : "Applying…")
    : !draft
      ? "Select a design"
      : draftItem && !draftItem.owned && !(draftItem.adminOnly && isAdmin) && draftItem.source === "shop"
        ? `Unlock · $${draftItem.price} LAVX`
        : "Apply design";

  return (
    <div className="xcd-designer">
      <div className="xcd-design-preview">
        <AccountArt {...previewDesign} owner={owner} opened={opened} className="xcd-art" />
      </div>

      <div className="xcd-tabs" role="group" aria-label="Design categories">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            className={tab === key ? "is-active" : ""}
            disabled={busy}
            onClick={() => { setTab(key); setHint(""); }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="xcd-design-scroll">
        {tab === "lavx" && (
          <button type="button" className="xcd-custom-entry" onClick={onCustom} disabled={busy}>
            <span className="xcd-custom-badge"><Icon name="palette" /></span>
            <span className="xcd-text">
              <b>Make it yours</b>
              <small>Eligible finish or personal photo</small>
            </span>
            <span className="xcd-custom-price">{isAdmin ? "Free" : "50 LAVX"}</span>
          </button>
        )}

        {hint && <p className="xcd-note xcd-hint" role="status">{hint}</p>}

        <div className="xcd-design-grid">
          {tab === "basic"
            ? BASE_DESIGNS.map(item => (
                <DesignTile
                  key={item.id}
                  design={{ designId: item.id }}
                  name={item.name}
                  meta="Included"
                  selected={activeId === item.id && !activeKey}
                  disabled={busy}
                  onPick={() => selectBasic(item)}
                  owner={owner}
                  opened={opened}
                />
              ))
            : items.map(item => (
                <DesignTile
                  key={item.id}
                  design={{ designKey: item.id }}
                  name={item.name}
                  meta={busyId === item.id ? "Unlocking…" : item.owned ? "Owned" : sourceText(item)}
                  selected={activeKey === item.id}
                  locked={!item.owned && !(item.adminOnly && isAdmin)}
                  disabled={busy}
                  onPick={() => selectCatalog(item)}
                  owner={owner}
                  opened={opened}
                />
              ))}
        </div>
      </div>

      <button
        type="button"
        className="xcd-primary xcd-apply-btn"
        disabled={busy || !canApply}
        onClick={handleApply}
      >
        {applyLabel}
      </button>
    </div>
  );
}

function CustomSheet({ initial, catalog, isAdmin, lavxBalance, vouchers, onApply, busy, owner, opened }) {
  const available = catalog.filter(eligibleCustom);
  const start = initial?.custom;
  const [mode, setMode] = useState(start?.photo ? "photo" : "design");
  const [key, setKey] = useState(available.some(item => item.id === start?.designKey) ? start.designKey : "");
  const [photo, setPhoto] = useState(start?.photo || "");
  const [voucherId, setVoucherId] = useState(0);
  const [localError, setLocalError] = useState("");
  const [preparing, setPreparing] = useState(false);

  const validVouchers = (vouchers || []).filter(v => ["custom_free", "custom_20", "custom_50"].includes(v.voucherType) && v.status === "inactive");
  const voucher = validVouchers.find(v => v.id === voucherId);
  const discount = voucher?.voucherType === "custom_free" ? 100 : voucher?.voucherType === "custom_50" ? 50 : voucher ? 20 : 0;
  const price = isAdmin ? 0 : CUSTOM_PRICE * (100 - discount) / 100;
  const custom = mode === "photo" ? { photo } : { designKey: key };

  async function pickPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPreparing(true);
    setLocalError("");
    try {
      setPhoto(await prepareCardImage(file));
    } catch (err) {
      setLocalError(err.message);
    } finally {
      setPreparing(false);
    }
  }

  const selected = mode === "photo" ? Boolean(photo) : Boolean(key);

  return (
    <div className="xcd-designer">
      <div className="xcd-tabs xcd-tabs--two" role="group" aria-label="Customization type">
        {[["design", "Choose design"], ["photo", "Your photo"]].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={mode === id ? "is-active" : ""}
            aria-pressed={mode === id}
            disabled={busy || preparing}
            onClick={() => { setMode(id); setLocalError(""); }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "design" ? (
        <>
          <p className="xcd-lead">Free-track Battle Pass and designs up to 50 LAVX. Premium and case exclusives stay exclusive.</p>
          <div className="xcd-design-grid">
            {available.map(item => (
              <DesignTile
                key={item.id}
                design={{ designKey: item.id }}
                name={item.name}
                meta="50 LAVX customization"
                selected={key === item.id}
                disabled={busy}
                onPick={() => setKey(item.id)}
                owner={owner}
                opened={opened}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="xcd-photo-preview">
          <AccountArt custom={photo ? { photo } : null} owner={owner} opened={opened} className="xcd-art" />
          <label className="xcd-photo-pick">
            <span className="xcd-ico"><Icon name="camera" /></span>
            <span className="xcd-text">
              {preparing ? "Preparing image…" : photo ? "Replace photo" : "Choose a photo"}
              <small>JPG, PNG or WebP · Up to 5 MB</small>
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || preparing}
              onChange={pickPhoto}
            />
          </label>
        </div>
      )}

      {validVouchers.length > 0 && (
        <label className="xcd-field">
          Customization voucher
          <select
            value={voucherId}
            disabled={busy}
            onChange={e => setVoucherId(Number(e.target.value))}
          >
            <option value={0}>No voucher</option>
            {validVouchers.map(v => (
              <option key={v.id} value={v.id}>
                {v.voucherType === "custom_free" ? "Free customization" : v.voucherType === "custom_50" ? "50% discount" : "20% discount"}
              </option>
            ))}
          </select>
        </label>
      )}

      {localError && <p className="xcd-error" role="alert">{localError}</p>}

      <div className="xcd-price">
        <span>
          <small>Customization</small>
          <b>{mode === "photo" ? "Personal photo" : "Card finish"}</b>
        </span>
        <strong>
          {price ? price + " LAVX" : "Free"}
          {discount > 0 && price > 0 && <small>Voucher -{discount}%</small>}
        </strong>
      </div>

      {!isAdmin && lavxBalance < price && (
        <p className="xcd-note">Available: {lavxBalance} LAVX. You need {price} LAVX.</p>
      )}

      <button
        type="button"
        className="xcd-primary"
        disabled={busy || preparing || !selected || (!isAdmin && lavxBalance < price)}
        onClick={() => onApply({ custom, voucherId })}
      >
        {busy ? "Saving…" : price ? "Apply · " + price + " LAVX" : "Apply for free"}
      </button>

      <p className="xcd-note xcd-note--center">
        {isAdmin ? "CEO customization is complimentary." : "Charged only when this customization is saved."}
      </p>
    </div>
  );
}

export { DesignSheet, CustomSheet, CUSTOM_PRICE, eligibleCustom };