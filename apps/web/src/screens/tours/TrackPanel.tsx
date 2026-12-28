import type { Season, SeasonReward } from '@cscremental/content';
import { seasonProgress, tiersReached, TOURS } from '@cscremental/sim';
import { RarityMark } from '../../art/items/RarityMark.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { useFormat } from '../../ui/use-format.ts';
import { rewardText } from './tour-text.ts';
import type { TourProps } from './TourScreen.tsx';

export function TrackPanel(props: TourProps & { readonly season: Season }) {
	const { state, content, tours, season } = props;
	const { whole } = useFormat();
	const reached = tiersReached(season, seasonProgress(tours, season.id).marks);

	return (
		<section className="panel tours-wide" aria-labelledby="tours-track-title">
			<header className="tours-heading">
				<h2 id="tours-track-title">Reward track</h2>
				<p className="muted number">
					{reached} of {season.track.length} tiers
				</p>
			</header>
			<p className="muted">
				Every {TOURS.marksPerTier} Marks reach a tier, and its reward comes by itself. After the
				last one, every {TOURS.marksPerCase} Marks bring another case.
			</p>
			<ol className="tours-track">
				{season.track.map((reward, index) => {
					const status = index < reached ? 'reached' : index === reached ? 'next' : 'later';
					// What a reached tier paid in Renown is unknown, because the amount grows.
					const text =
						reward.kind === 'renown' && status === 'reached'
							? 'Renown'
							: rewardText(reward, season.caseId, state, content, whole);
					return (
						<li
							key={index}
							className={`tours-tier tours-${status}`}
							aria-current={status === 'next' ? 'step' : undefined}
						>
							<span className="tours-tier-number number">
								<span className="visually-hidden">Tier </span>
								{index + 1}
								{status === 'reached' && <Check />}
							</span>
							<RewardIcon reward={reward} />
							<span>{text}</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

function RewardIcon({ reward }: { reward: SeasonReward }) {
	switch (reward.kind) {
		case 'cases':
			return <Icon name="cases" />;
		case 'cosmetic':
		case 'signatureLook':
			return <Icon name="style" />;
		case 'renown':
			return <Icon name="tree" />;
		case 'itemChoice':
			return <RarityMark rarity={reward.rarity} />;
	}
}

function Check() {
	return (
		<>
			<svg className="tours-check" viewBox="0 0 12 12" aria-hidden="true">
				<path d="m2 6.5 2.8 2.8L10 3.5" />
			</svg>
			<span className="visually-hidden"> reached</span>
		</>
	);
}
