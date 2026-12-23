// The next matches, one at a time: Barça's chance in one big number between the two crests, the clock,
// and three tiles that open what lies behind it: the likely scores, the keys, the two teams measured
// against each other. Server components; words, scores and the countdown switch language on the client.

import type { CSSProperties, ReactNode } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { BRAIN_FORM_MATCHES, STAGE_KEYS_SHOWN } from "@/config/insights";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { kickoffTime } from "../../matches/sides";
import { isFullBreakdown, type BrainData, type Breakdown, type ThinBreakdown } from "../brain/build";
import { FixtureTabs } from "../brain/FixtureTabs";
import { forecastMatch, percentOf, percentShares, strengthsFrom, type MatchForecast } from "../brain/forecast";
import { Countdown } from "../brain/Motion";
import { pointsPerMatch, teamMatches, type TeamProfile } from "../brain/profile";
import { KeySentence, WithTeam } from "../brain/Words";
import { Crest } from "../Face";
import { Competition, FormStrip, Kickoff, MatchDay, Score, Team } from "../Localized";
import { Duel } from "./Duel";
import { SceneCount } from "./SceneCount";
import { Sheet } from "./Sheet";

type AnyBreakdown = Breakdown | ThinBreakdown;

/** How likely each result is; null when there are too few matches to say. */
function forecastOf(breakdown: AnyBreakdown, data: BrainData): MatchForecast | null {
  if (!isFullBreakdown(breakdown)) return null;
  const strengths = strengthsFrom(data.results, breakdown.competitionId);
  const { match } = breakdown;
  return strengths ? forecastMatch(strengths, data.barcaId, match.opponent?.id ?? "", match.isHome) : null;
}

const winShare = (forecast: MatchForecast) => percentShares([forecast.win, forecast.draw, forecast.loss])[0] ?? "";

/** The very next match's chance of a Barça win, for the film strip. */
export function nextWinChance(breakdowns: AnyBreakdown[], data: BrainData): string | null {
  const forecast = breakdowns[0] ? forecastOf(breakdowns[0], data) : null;
  return forecast && winShare(forecast);
}

export function NextMatch({ breakdowns, data }: { breakdowns: AnyBreakdown[]; data: BrainData }) {
  return (
    <>
      <h2 id="next-title" className="sr-only">
        <T k="dossier.next.title" />
      </h2>
      <FixtureTabs
        tabs={breakdowns.map((breakdown) => (
          <Tab key={breakdown.match.id} breakdown={breakdown} />
        ))}
        panels={breakdowns.map((breakdown) => (
          <Panel key={breakdown.match.id} breakdown={breakdown} data={data} />
        ))}
      />
    </>
  );
}

function Tab({ breakdown: { match } }: { breakdown: AnyBreakdown }) {
  return (
    <>
      <span className="iv-tab-crest">
        <Crest url={match.opponent?.logoUrl ?? null} size={32} fit />
      </span>
      <span className="iv-tab-text">
        <span className="iv-tab-name">{match.opponent && <Team name={match.opponent.name} />}</span>
        <span className="iv-tab-date">
          <MatchDay date={match.kickoffAt} />
        </span>
      </span>
    </>
  );
}

function Panel({ breakdown, data }: { breakdown: AnyBreakdown; data: BrainData }) {
  const full = isFullBreakdown(breakdown) ? breakdown : null;
  const { match } = breakdown;
  const opponent = match.opponent?.name ?? "";
  const crest = match.opponent?.logoUrl ?? null;
  const forecast = forecastOf(breakdown, data);
  const likely = forecast?.scores[0];
  return (
    <>
      <p className="iv-stage-meta">
        <Competition name={match.competition} />
        {" · "}
        <T k={match.isHome ? "common.atHome" : "common.away"} />
        {" · "}
        <Kickoff date={match.kickoffAt} />
      </p>
      {/* Barça always stand at the start, home or away, as in every comparison on this page. */}
      <div className="iv-face">
        <span className="iv-team">
          <Crest url={BARCA_CREST_URL} size={160} fit />
          <span>
            <T k="brain.side.barca" />
          </span>
        </span>
        {forecast && (
          <p className="iv-win">
            <b dir="ltr">
              <SceneCount text={winShare(forecast)} />
            </b>
            <span>
              <T k="stage.odds.win" />
            </span>
          </p>
        )}
        <span className="iv-team">
          <Crest url={crest} size={160} fit />
          <span>
            <Team name={opponent} />
          </span>
        </span>
      </div>
      {/* No hour yet: counting the seconds to a time nobody has set would be made up. */}
      {kickoffTime(match.kickoffAt, "en") && <Countdown kickoff={match.kickoffAt.toISOString()} />}
      {forecast && <Odds forecast={forecast} opponent={opponent} />}
      {full ? (
        <div className="iv-tiles">
          {forecast && likely && (
            <Sheet
              label="stage.odds.scores"
              triggerClass="iv-tile"
              trigger={
                <>
                  <b>
                    <Score goalsFor={likely.goalsFor} goalsAgainst={likely.goalsAgainst} />
                  </b>
                  <span>
                    <T k="stage.odds.scores" />
                  </span>
                </>
              }
            >
              <LikelyScores forecast={forecast} />
            </Sheet>
          )}
          <Sheet
            label="brain.keys.title"
            triggerClass="iv-tile"
            trigger={
              <>
                <b>{Math.min(full.keys.length, STAGE_KEYS_SHOWN)}</b>
                <span>
                  <T k="brain.keys.title" />
                </span>
              </>
            }
          >
            <Keys breakdown={full} opponent={opponent} />
          </Sheet>
          <Sheet
            label="stage.tape.title"
            triggerClass="iv-tile"
            trigger={
              <>
                <span className="iv-tile-crests">
                  <Crest url={BARCA_CREST_URL} size={28} fit />
                  <Crest url={crest} size={28} fit />
                </span>
                <span>
                  <T k="stage.tape.title" />
                </span>
              </>
            }
          >
            <Tape breakdown={full} data={data} />
          </Sheet>
        </div>
      ) : (
        <p className="iv-thin">
          {"reason" in breakdown && breakdown.reason === "no-opponent" ? (
            <WithTeam k="brain.thin.noOpponent" opponent={opponent} />
          ) : (
            <T k="brain.thin.noCompetition" />
          )}
        </p>
      )}
    </>
  );
}

function Odds({ forecast, opponent }: { forecast: MatchForecast; opponent: string }) {
  const outcomes = [
    { who: "win", chance: forecast.win, label: <T k="stage.odds.win" /> },
    { who: "draw", chance: forecast.draw, label: <T k="stage.odds.draw" /> },
    { who: "loss", chance: forecast.loss, label: <WithTeam k="stage.odds.loss" opponent={opponent} /> },
  ];
  const shares = percentShares(outcomes.map((outcome) => outcome.chance));
  return (
    <div className="iv-odds">
      <div className="iv-odds-bar" aria-hidden="true">
        {outcomes.map((outcome) => (
          <i key={outcome.who} data-who={outcome.who} style={{ flexGrow: outcome.chance }} />
        ))}
      </div>
      <ul className="iv-odds-key">
        {outcomes.map((outcome, i) => (
          <li key={outcome.who} data-who={outcome.who}>
            <b dir="ltr">{shares[i]}</b> <span>{outcome.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LikelyScores({ forecast }: { forecast: MatchForecast }) {
  const most = Math.max(...forecast.scores.map((score) => score.chance)) || 1;
  return (
    <>
      <ol className="iv-scores">
        {forecast.scores.map((score) => (
          <li key={`${score.goalsFor}-${score.goalsAgainst}`}>
            <b>
              <Score goalsFor={score.goalsFor} goalsAgainst={score.goalsAgainst} />
            </b>
            <i aria-hidden="true">
              <i style={{ "--to": score.chance / most } as CSSProperties} />
            </i>
            <span dir="ltr">{percentOf(score.chance)}</span>
          </li>
        ))}
      </ol>
      <p className="iv-fine">
        <T k="stage.odds.note" />
      </p>
    </>
  );
}

/* ---------- What will decide it ---------- */

function Keys({ breakdown, opponent }: { breakdown: Breakdown; opponent: string }) {
  const keys = breakdown.keys.slice(0, STAGE_KEYS_SHOWN);
  if (keys.length === 0) {
    return (
      <p className="iv-note">
        <T k="brain.keys.none" />
      </p>
    );
  }
  return (
    <ol className="iv-keys">
      {keys.map((key) => (
        <li key={key.id} data-tone={key.tone}>
          <b className="iv-key-figure" dir="ltr">
            {key.figure}
          </b>
          <div>
            <span className="iv-key-tone">
              <T k={`brain.keys.${key.tone}`} />
            </span>
            <p>
              <KeySentence matchKey={key} opponent={opponent} />
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- The two teams, measure by measure ---------- */

const perMatch = (total: number, matches: number) => (matches === 0 ? null : total / matches);
const oneDecimal = (value: number) => value.toFixed(1);

const TAPE: { k: TextKey; value: (p: TeamProfile) => number | null; format: (v: number) => string; lowerIsBetter?: boolean }[] = [
  { k: "stage.tape.points", value: (p) => pointsPerMatch(p.overall), format: oneDecimal },
  { k: "stage.tape.goals", value: (p) => perMatch(p.overall.goalsFor, p.overall.played), format: oneDecimal },
  {
    k: "stage.tape.conceded",
    value: (p) => perMatch(p.overall.goalsAgainst, p.overall.played),
    format: oneDecimal,
    lowerIsBetter: true,
  },
  { k: "stage.tape.clean", value: (p) => perMatch(p.cleanSheets, p.overall.played), format: percentOf },
  { k: "stage.tape.late", value: (p) => perMatch(p.halves.scoredSecond, p.halves.matches), format: oneDecimal },
];

function Tape({ breakdown: { barca, opponent, match, competitionId }, data }: { breakdown: Breakdown; data: BrainData }) {
  const form = (teamId: string): ReactNode => (
    <FormStrip
      outcomes={teamMatches(data.results, teamId, competitionId)
        .slice(-BRAIN_FORM_MATCHES)
        .map((m) => m.outcome)}
    />
  );
  return (
    <>
      <div className="iv-tape-teams">
        <span>
          <Crest url={BARCA_CREST_URL} size={26} />
          {form(data.barcaId)}
        </span>
        <span>
          {form(match.opponent?.id ?? "")}
          <Crest url={match.opponent?.logoUrl ?? null} size={26} />
        </span>
      </div>
      <ul className="iv-duels">
        {TAPE.map((row) => (
          <Duel
            key={row.k}
            label={<T k={row.k} />}
            ours={row.value(barca.profile)}
            theirs={row.value(opponent.profile)}
            format={row.format}
            lowerIsBetter={row.lowerIsBetter}
          />
        ))}
      </ul>
      <p className="iv-fine">
        <T k="stage.tape.note" />
      </p>
    </>
  );
}
