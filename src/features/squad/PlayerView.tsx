"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { SquadPlayer } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { displayCompetition, formatOptionalStat } from "../home/format";
import type { Story } from "../news/stories";
import { getJersey } from "./jersey-data";
import { isLaMasia } from "./la-masia";
import { PlayerShare } from "./PlayerShare";
import { ShirtBack } from "./ShirtBack";
import { formatGoalsPerMatch, formatShareOfGoals, getAge, getPlayerTotals, splitName } from "./squad-stats";
import "./player.css";

type PlayerViewProps = {
  player: SquadPlayer;
  now: Date;
  teamGoals: number;
  /** Only the stories that name this player. */
  stories: Story[];
  previous: SquadPlayer;
  next: SquadPlayer;
};

function Figures({ player, teamGoals }: { player: SquadPlayer; teamGoals: number }) {
  const t = useT();
  const totals = getPlayerTotals(player);
  const figures = [
    { label: t("player.goals"), value: String(totals.goals) },
    { label: t("player.assists"), value: formatOptionalStat(totals.assists) },
    { label: t("player.played"), value: formatOptionalStat(totals.matches) },
    { label: t("player.perMatch"), value: formatGoalsPerMatch(totals) },
    { label: t("player.share"), value: formatShareOfGoals(totals.goals, teamGoals) },
  ].filter((figure): figure is { label: string; value: string } => figure.value !== null);
  return (
    <dl className="pl-figures">
      {figures.map(({ label, value }) => (
        <div key={label}>
          <dd>
            <bdi>{value}</bdi>
          </dd>
          <dt>{label}</dt>
        </div>
      ))}
    </dl>
  );
}

function Competitions({ player }: { player: SquadPlayer }) {
  const t = useT();
  const language = useLanguage();
  return (
    <table className="pl-table">
      <thead>
        <tr>
          <th scope="col">{t("player.competition")}</th>
          <th scope="col">{t("player.played")}</th>
          <th scope="col">{t("player.goals")}</th>
          <th scope="col">{t("player.assists")}</th>
        </tr>
      </thead>
      <tbody>
        {player.stats.map((row) => (
          <tr key={row.competition}>
            <th scope="row">{displayCompetition(row.competition, language)}</th>
            <td>{formatOptionalStat(row.matches)}</td>
            <td>{row.goals}</td>
            <td>{formatOptionalStat(row.assists)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Step({ to, direction }: { to: SquadPlayer; direction: "prev" | "next" }) {
  const t = useT();
  return (
    <Link
      href={`/squad/${to.id}`}
      className="ov-card pl-step"
      data-to={direction}
      aria-label={`${t(`player.${direction}`)}: ${to.name}`}
    >
      <Icon name="arrow" />
      <ShirtBack jersey={getJersey(to)} keeper={to.position === "GK"} className="pl-step-shirt" />
      <bdi>{to.name}</bdi>
    </Link>
  );
}

/** One player: the back of the shirt, then the season in figures. */
export function PlayerView({ player, now, teamGoals, stories, previous, next }: PlayerViewProps) {
  const t = useT();
  const language = useLanguage();
  const age = getAge(player.birthDate, now);
  const { given, family } = splitName(player.name);
  const details = [
    t(player.position ? `position.${player.position}` : "position.none"),
    age !== null && t("player.age", { n: age }),
    player.nationality,
    isLaMasia(player) && t("squad.masiaGrad"),
  ].filter(Boolean);

  return (
    <article className="ov-page">
      <header className="pl-head">
        <ShirtBack jersey={getJersey(player)} keeper={player.position === "GK"} className="pl-shirt" />
        <div className="pl-words">
          <h1 className="pl-name">
            <bdi>
              {given && <span>{given} </span>}
              {family}
            </bdi>
          </h1>
          <p className="pl-details">{details.join(" · ")}</p>
          {player.stats.length === 0 ? (
            <p className="section-note">{t("player.noStats")}</p>
          ) : (
            <Figures player={player} teamGoals={teamGoals} />
          )}
        </div>
      </header>

      <div className="ov-wrap ov-col">
        <div className="ov-grid">
          <div className="ov-col">
            {player.stats.length > 0 && (
              <section className="ov-card">
                <Competitions player={player} />
              </section>
            )}
            {stories.length > 0 && (
              <section className="ov-card" aria-labelledby="player-press">
                <h2 id="player-press" className="ov-title">
                  {t("player.press")}
                </h2>
                <ul className="pl-press">
                  {stories.map(({ id, lead }) => (
                    <li key={id}>
                      <a href={lead.url} target="_blank" rel="noreferrer">
                        <span dir="auto">{(language === "he" && lead.titleHe) || lead.titleEn || lead.titleOriginal}</span>
                        <bdi>{lead.outlet}</bdi>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <section className="ov-card" aria-labelledby="player-share">
            <h2 id="player-share" className="ov-title">
              {t("player.shareThis")}
            </h2>
            <PlayerShare id={player.id} name={player.name} />
          </section>
        </div>
        <nav className="pl-steps" aria-label={t("squad.title")}>
          <Step to={previous} direction="prev" />
          <Step to={next} direction="next" />
        </nav>
      </div>
    </article>
  );
}
