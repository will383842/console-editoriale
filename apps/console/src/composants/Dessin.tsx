/** Les dessins des écrans vides et des seuils : une lampe de bureau, et ce qu'elle éclaire. */
import type { ReactNode } from 'react';
import s from './dessin.module.css';

const Lampe = ({ allumee }: { allumee: boolean }) => (
  <>
    {allumee && <path className={s.lueur} d="M85 51 114 38 158 116H72Z" />}
    <path className={s.trait} d="M44 110 34 72 78 36" />
    <path className={s.accent} d="M70 30c6-9 20-13 29-7l17 17-33 16c-10-4-16-15-13-26Z" />
    <circle className={s.plein} cx="34" cy="72" r="4.5" />
    <path className={s.encre} d="M26 116v-3a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v3Z" />
  </>
);
const Table = () => <path className={s.trait} d="M10 118h180" />;

const DESSINS = {
  /** La lampe éclaire une feuille blanche. */
  lampe: (
    <>
      <Lampe allumee />
      <path className={s.feuille} d="M96 112l8-34h44l-8 34Z" />
      <path className={s.fin} d="M111 88h24M109 96h24M107 104h14" />
      <Table />
    </>
  ),
  /** Tout est fait : la lampe est éteinte, la pile est rangée. */
  repos: (
    <>
      <Lampe allumee={false} />
      <path className={s.feuille} d="M98 108h60v8H98zM102 98h60v8h-60zM96 88h60v8H96z" />
      <path className={s.accent} d="M168 116V98h14v18Z" />
      <path className={s.trait} d="M175 98c0-8-6-10-6-18M175 98c0-10 6-12 8-20" />
      <Table />
    </>
  ),
  /** La prise est débranchée. */
  panne: (
    <>
      <Lampe allumee={false} />
      <path className={s.trait} d="M62 114h26c14 0 10-24 24-24h8" />
      <path className={s.encre} d="M120 82h12v16h-12z" />
      <path className={s.trait} d="M132 86h7M132 94h7" />
      <path className={s.feuille} d="M156 76h22v28h-22z" />
      <path className={s.fin} d="M163 86v3M171 86v3" />
      <Table />
    </>
  ),
  /** On cherche dans les fiches. */
  recherche: (
    <>
      <path className={s.feuille} d="M30 44h54v66H30zM74 34h54v76H74z" />
      <path className={s.fin} d="M84 50h30M84 60h34M84 70h20M40 58h24M40 68h20" />
      <circle className={s.verre} cx="134" cy="70" r="24" />
      <path className={s.epais} d="m152 88 20 22" />
      <Table />
    </>
  ),
  /** Une feuille s'envole. */
  sortie: (
    <>
      <Lampe allumee />
      <path className={s.accent} d="M186 22 128 50l20 8 8 20Z" />
      <path className={s.fin} d="M148 58 186 22M118 84c4-8 10-14 18-16M132 94c2-5 5-8 10-10" />
      <Table />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type NomDessin = keyof typeof DESSINS;

export function Dessin({ nom }: { nom: NomDessin }) {
  return (
    <svg className={s.dessin} viewBox="0 0 200 124" aria-hidden="true" focusable="false">
      {DESSINS[nom]}
    </svg>
  );
}
