import type * as E from "../../spec-engine/engine.js";
import translations from "./translations.json";
export const names: Record<string, string> = {
  아이돌: "Idol",
  스타시커: "Star Seeker",
  "직업 공용": "All classes",
  "이카로스의 날개": "Wings of Icarus",
  "리키모 펠케": "Rikimo Felke",
  "아마란스 노바": "Amaranth Nova",
  "노르니르의 눈물": "Tears of Nornir",
  플레로마: "Pleroma",
  에메랄디아: "Emeraldia",
  "[증명의탑] 30층 이상": "Tower of Proof · Floor 30+",
  없음: "None",
  초신수: "Lustral",
  "초신수(광기)": "Lustral (Madness)",
  베아트리체: "Beatrice",
  카르디안: "Kardian",
  이레이저: "Erazer",
  유니아: "Yunia",
  리치링: "Richling",
  아리아: "Aria",
};
export function label(name: string): string {
  if (name?.endsWith(" · Custom")) return label(name.slice(0, -9)) + " · Custom";
  return (
    (translations.classes as Record<string, string>)[name] ??
    names[name] ??
    translations.skills.find((s) => s.name === name)?.englishName ??
    name
  );
}
export const skillLabel = (skill: E.DirectHitSkill | E.PlacementSkill) =>
  translations.skills.find(
    (s) => s.job === skill.job && (s.name === skill.name || skill.legacyNames?.includes(s.name)),
  )?.englishName ?? label(skill.name);
export const fmt = (value: number, decimals = 0) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : "—";
export const compact = (value: number) =>
  !Number.isFinite(value)
    ? "—"
    : Math.abs(value) >= 1e9
      ? `${fmt(value / 1e9, 2)}B`
      : Math.abs(value) >= 1e6
        ? `${fmt(value / 1e6, 2)}M`
        : fmt(value);
export const percent = (value: number) => `${value > 0 ? "+" : ""}${fmt(value, 2)}%`;
export const ratio = (before: number, after: number) => (before ? (after / before - 1) * 100 : 0);
