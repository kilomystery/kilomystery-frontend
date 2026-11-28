"use client";

import { useEffect, useRef, useState } from "react";
import { edition, kg } from "@/app/lib/rewards/format";
import type { Campaign } from "@/app/lib/rewards/rules";
import styles from "./rewards.module.css";

const sizes = {
  "Stories e Reels · 1080 × 1920": [1080,1920], "Feed · 1080 × 1350": [1080,1350],
  "Quadrato · 1080 × 1080": [1080,1080], "Banner · 1920 × 1080": [1920,1080],
} as const;

function load(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function fitted(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.min(w / image.width, h / image.height);
  ctx.drawImage(image, x + (w - image.width * scale) / 2, y + (h - image.height * scale) / 2, image.width * scale, image.height * scale);
}

export function RewardsGraphics({ campaign }: { campaign: Campaign }) {
  const formats = Object.keys(sizes) as (keyof typeof sizes)[];
  const [format, setFormat] = useState(formats[0]);
  const [template, setTemplate] = useState("Nuova edizione");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const goal = campaign.config.goalGrams;
  const percent = Math.min(1, campaign.grams / goal);
  const options = [
    ["Nuova edizione", true], ["25% raggiunto", percent >= .25], ["50% raggiunto", percent >= .50],
    ["75% raggiunto", percent >= .75], ["Ultimi 100 kg", percent < 1 && goal - campaign.grams <= 100000],
    ["Obiettivo raggiunto", campaign.goal_at != null], ["Premio assegnato", campaign.awarded_at != null],
  ] as const;
  const selected = options.some(([label, enabled]) => label === template && enabled) ? template : "Nuova edizione";

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    let cancelled = false;
    setReady(false);
    setError("");
    void (async () => {
      if (!campaign.config.images[0]) throw new Error();
      const [logo, prize] = await Promise.all([load("/logo.png"), load(campaign.config.images[0])]);
      if (cancelled) return;
      const [w,h] = sizes[format];
      node.width = w;
      node.height = h;
      const pad = Math.round(Math.min(w,h) * .085);
      const gradient = ctx.createLinearGradient(0,0,w,h);
      gradient.addColorStop(0, "#130a22");
      gradient.addColorStop(.65, "#4e257c");
      gradient.addColorStop(1, "#211132");
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,w,h);
      fitted(ctx, logo, pad, pad * .48, w * .23, pad);
      const landscape = w > h;
      const prizeW = landscape ? w * .39 : w - 2 * pad;
      const prizeX = landscape ? w - prizeW - pad / 2 : pad;
      const prizeY = landscape ? 1.6 * pad : h * .40;
      const prizeH = landscape ? h * .59 : h * .34;
      const glow = ctx.createRadialGradient(prizeX + prizeW / 2, prizeY + prizeH / 2, 0, prizeX + prizeW / 2, prizeY + prizeH / 2, Math.min(prizeW, prizeH) * .75);
      glow.addColorStop(0,"#ac73f4a0");
      glow.addColorStop(1,"#ac73f400");
      ctx.fillStyle = glow;
      ctx.fillRect(prizeX,prizeY,prizeW,prizeH);
      fitted(ctx, prize, prizeX, prizeY, prizeW, prizeH);
      const textW = landscape ? w * .51 : w - 2 * pad;
      ctx.fillStyle = "#d0ff67";
      ctx.font = "bold 34px system-ui";
      ctx.fillText(`REWARDS ${edition(campaign.edition)} · ${selected.toUpperCase()}`,pad, h * .22,textW);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 89px system-ui";
      ctx.fillText(campaign.config.prize,pad,h * .33,textW);
      ctx.font = "800 49px system-ui";
      ctx.fillText(`${kg(campaign.grams)} / ${kg(goal)} kg`,pad,h * .79,textW);
      ctx.font = "bold 33px system-ui";
      ctx.fillText(`${kg(Math.max(0, goal - campaign.grams))} kg mancanti`,pad,h * .84,textW);
      ctx.fillStyle = "#ffffff40";
      ctx.fillRect(pad,h * .87,w - pad * 2,15);
      ctx.fillStyle = "#d0ff67";
      ctx.fillRect(pad,h * .87,(w - pad * 2) * percent,15);
      ctx.font = "bold 34px system-ui";
      ctx.fillText("kilomystery.com",pad,h * .945,textW);
      setReady(true);
    })().catch(() => { if (!cancelled) setError("Carica un’immagine premio PNG, JPG o WebP nella campagna per generare la grafica."); });
    return () => { cancelled = true; };
  }, [campaign.edition, campaign.config.images, campaign.config.prize, campaign.grams, format, goal, percent, selected]);

  function download() {
    try {
      canvas.current?.toBlob(blob => {
        if (!blob) { setError("Esportazione PNG temporaneamente non disponibile."); return; }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = `kilomystery-rewards-${campaign.edition}.png`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch { setError("Carica l’immagine sul sito per consentire l’esportazione PNG."); }
  }

  return <div className={styles.stack}>
    <div className={styles.form}><label>Formato<select value={format} onChange={event => setFormat(event.target.value as typeof format)}>
      {formats.map(item => <option key={item}>{item}</option>)}
    </select></label><label>Template<select value={selected} onChange={event => setTemplate(event.target.value)}>
      {options.map(([label, enabled]) => <option key={label} disabled={!enabled}>{label}</option>)}
    </select></label></div>
    {error && <p role="status">{error}</p>}
    <canvas ref={canvas} className={styles.canvas} hidden={!ready} aria-label="Anteprima della grafica social" />
    <div><button className={styles.cta} disabled={!ready} onClick={download}>Esporta PNG</button></div>
  </div>;
}
