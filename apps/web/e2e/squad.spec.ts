import { SAMPLES_URL } from './samples.ts';
import { expect, test } from './test.ts';

test.use({ baseURL: SAMPLES_URL });

test('opens the second squad once the best circuit is 10', async ({ page }) => {
	await page.addInitScript(() => sessionStorage.setItem('cscremental/title-seen', 'yes'));
	await page.goto('/?sample=fullTeam#team');
	await expect(page.getByRole('link', { name: 'Team' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Squad' })).toHaveCount(0);

	await page.goto('/?sample=secondSquad#team');
	await page.getByRole('link', { name: 'Squad' }).click();
	await expect(page.getByRole('heading', { name: 'Second squad' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Squad', exact: true })).toBeVisible();
	// Sample content names each job after its id.
	const job = page.getByRole('group', { name: 'Job', exact: true });
	await expect(job.getByRole('radio', { name: 'prize-money' })).toBeChecked();
	await job.getByRole('radio', { name: 'scouting' }).click();
	await expect(job.getByRole('radio', { name: 'scouting' })).toBeChecked();
	await expect(page.getByText('Shared loadout')).toBeVisible();
});

test('keeps the squad hidden before circuit 10', async ({ page }) => {
	await page.addInitScript(() => sessionStorage.setItem('cscremental/title-seen', 'yes'));
	await page.goto('/?sample=fullTeam#team');
	await expect(page.getByRole('link', { name: 'Recruits' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Squad' })).toHaveCount(0);
});
