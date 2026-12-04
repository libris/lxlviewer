import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DEFAULT_FACETS_EXPANDED } from '#lib/constants/facets.js';

test.beforeEach(async ({ page }) => {
	await page.goto('/find?_q=f&_limit=20&_offset=0&_sort=&_spell=true');
});

test('should not have any detectable a11y issues', async ({ page }) => {
	const accessibilityScanResults = await new AxeBuilder({ page })
		.exclude('[role="combobox"][aria-placeholder]') // aria-placeholder issue in supersearch is a false alarm (see https://github.com/w3c/aria/issues/2689)
		.analyze();
	await expect.soft(accessibilityScanResults.violations).toEqual([]);
});

test('page displays the site header', async ({ page }) => {
	await expect(page.getByRole('banner')).toBeVisible();
});

test('page displays the correct title', async ({ page }) => {
	await expect(page).toHaveTitle('f | Sökresultat | Libris');
	await page.goto('/find?_q=*&_limit=20&_offset=0');
	await expect(page).toHaveTitle('Sökresultat | Libris');
});

test('page has a search input', async ({ page }) => {
	await expect(page.getByTestId('supersearch').nth(0)).toBeVisible();
});

test('can change the language', async ({ page }) => {
	await page.getByTestId('change-lang').click();
	await expect(page).toHaveURL(/\/en\/find/);
});

test('displays 20 search cards on a page', async ({ page }) => {
	await expect(page.getByTestId('resource-card')).toHaveCount(20);
});

test('search card contains a link', async ({ page }) => {
	await expect(page.getByTestId('resource-card').first().getByRole('link').first()).toHaveAttribute(
		'href'
	);
});

test('displays facets', async ({ page }) => {
	await expect(page.getByTestId('facets')).toBeVisible();
});

test('facet groups can toggle', async ({ page }) => {
	await expect(page.getByTestId('facet-list').first()).toBeVisible();
	await page.getByTestId('facet-toggle').first().click();
	await expect(page.getByTestId('facet-list').first()).toBeHidden();
	await page.getByTestId('facet-toggle').first().click();
	await expect(page.getByTestId('facet-list').first()).toBeVisible();
});

test('opening and sorting the facet sets a cookie', async ({ page, context }) => {
	const beforeCookies = await context.cookies();
	expect(beforeCookies).toEqual([]);
	await page.waitForLoadState('networkidle');
	await page.locator('summary').filter({ hasText: 'Språk' }).click();
	await page.getByTestId('facet-sort-language').selectOption('alpha.asc');
	const afterCookies = await context.cookies();
	const firstCookie = afterCookies[0];
	expect(firstCookie.name).toEqual('userSettings');
	const userSettings = JSON.parse(decodeURIComponent(firstCookie.value));

	expect(userSettings).toMatchObject({
		facetExpanded: {
			language: 'OPEN'
		},
		facetSort: {
			language: 'alpha.asc'
		}
	});
});

test('facet opened/closed state is preserved', async ({ page, context }) => {
	const beforeCookies = await context.cookies();
	expect(beforeCookies).toEqual([]);

	const firstClosed = DEFAULT_FACETS_EXPANDED;

	await expect(page.getByTestId('facet-list').first()).toBeVisible();
	await expect(page.getByTestId('facet-list').nth(firstClosed)).toBeHidden();

	await page.getByTestId('facet-toggle').first().click();
	await page.getByTestId('facet-toggle').nth(firstClosed).click();

	await expect(page.getByTestId('facet-list').first()).toBeHidden();
	await expect(page.getByTestId('facet-list').nth(firstClosed)).toBeVisible();

	await page.goto('/find?_q=f&_limit=20&_offset=0&_sort=&_i=f');
	await page.waitForURL('/find?_q=f&_limit=20&_offset=0&_sort=&_i=f');
	await expect(page.getByTestId('facet-list').first()).toBeHidden();
	await expect(page.getByTestId('facet-list').nth(firstClosed)).toBeVisible();
});

test('myLibraries filter is visible (when not active)', async ({ page }) => {
	await expect(page.getByText('Avgränsa till favoritbibliotek')).toBeVisible();
});

test('select myLibraries filter adds filter alias to url', async ({ page }) => {
	await expect(page).not.toHaveURL(/alias-myLibraries/);
	await page.getByText('Avgränsa till favoritbibliotek').click();
	await expect(page).toHaveURL(/alias-myLibraries/);
});

test('myLibraries without favourite libraries shows a message', async ({ page }) => {
	await expect(page.getByTestId('my-libraries-warning')).not.toBeVisible();
	await page.getByText('Avgränsa till favoritbibliotek').click();
	await expect(page.getByTestId('my-libraries-warning')).toBeVisible();
});

test('user sorting is persisted after navigating', async ({ page }) => {
	await page.locator('summary').filter({ hasText: 'Språk' }).click();
	const langFacetSort = await page.getByTestId('facet-sort-language');
	await expect(langFacetSort).toHaveValue('hits.desc');
	await langFacetSort.selectOption('alpha.asc');
	await page.goto('/find?_q=a&_limit=20&_offset=0&_sort=&_i=f');
	await page.waitForLoadState('networkidle');

	await page.locator('summary').filter({ hasText: 'Språk' }).click();
	const langFacetSortNew = await page.getByTestId('facet-sort-language');
	await expect(langFacetSortNew).toHaveValue('alpha.asc');
});

test('displays hits info', async ({ page }) => {
	await expect(page.getByTestId('result-info')).toBeVisible();
});

test('has a sort select', async ({ page }) => {
	await expect(page.getByTestId('sort-select')).toBeVisible();
});

test('sorting changes the sort param', async ({ page }) => {
	await page.getByTestId('sort-select').locator('select').selectOption('_sortKeyByLang.sv');
	await expect(page).toHaveURL(/_sort=_sortKeyByLang.sv/);
});

test('change sort -> facets are updated with new sorting', async ({ page }) => {
	const link = page.getByTestId('facets').getByRole('link', { name: 'Fysisk resurs' });
	await expect(link).not.toHaveAttribute('href', /_sortKeyByLang\.sv/);
	await page.getByTestId('sort-select').locator('select').selectOption('_sortKeyByLang.sv');
	await page.waitForLoadState('networkidle');
	await expect(link).toHaveAttribute('href', /_sortKeyByLang\.sv/);
});

test('has a view select', async ({ page }) => {
	await expect(page.getByLabel('Visningsläge')).toBeVisible();
});

test('selecting "gallery" produces a grid view', async ({ page }) => {
	const list = page.locator('.search-result-content').getByRole('list', { name: 'Sökresultat' });
	await expect(list).toContainClass('flex');
	await page.getByLabel('Visningsläge').selectOption('gallery');
	await expect(list).toContainClass('grid');
});

test('changing view mode sets a cookie', async ({ page, context }) => {
	const beforeCookies = await context.cookies();
	expect(beforeCookies).toEqual([]);
	await page.getByLabel('Visningsläge').selectOption('gallery');

	const afterCookies = await context.cookies();
	const firstCookie = afterCookies[0];
	expect(firstCookie.name).toEqual('userSettings');
	const userSettings = JSON.parse(decodeURIComponent(firstCookie.value));
	expect(userSettings.viewMode).toMatch('gallery');
});

test('user view select is preserved', async ({ page }) => {
	const list = page.locator('.search-result-content').getByRole('list', { name: 'Sökresultat' });
	await page.getByLabel('Visningsläge').selectOption('gallery');
	await page.reload();
	await expect(list).toContainClass('grid');
});

test('has pagination', async ({ page }) => {
	await expect(page.getByTestId('pagination')).toBeVisible();
});

test('can paginate to next and previous', async ({ page }) => {
	await expect(page).not.toHaveURL(/_offset=20/);
	await page.getByTestId('pagination').getByLabel('Nästa sida').click();
	await expect(page).toHaveURL(/_offset=20/);
	await page.getByTestId('pagination').getByLabel('Föregående sida').click();
	await expect(page).not.toHaveURL(/_offset=/);
});

test('focus is placed in opened modals and restored on close', async ({ page }) => {
	const holdingLink = page.getByTestId('holding-link').first();
	await holdingLink.click();

	const closeBtn = page.getByTestId('close-modal').first();
	await expect(closeBtn).toBeFocused();
	await closeBtn.click();
	await expect(holdingLink).toBeFocused();
});

test('closing the filter panel puts focus in panel on open btn', async ({ page }) => {
	await page.locator('#collapse-leading-pane-btn').click();
	await expect(page.locator('#expand-leading-pane-btn')).toBeFocused();
});

test('opening the filter panel puts focus in toolbar on close btn', async ({ page }) => {
	await page.locator('#collapse-leading-pane-btn').click();
	await page.locator('#expand-leading-pane-btn').click();
	await expect(page.locator('#collapse-leading-pane-btn')).toBeFocused();
});

test('filter panel can be resized using keyboard and loses focus on Tab', async ({ page }) => {
	const leadingPane = page.locator('#leading-pane');
	const slider = page.locator('[role="slider"][aria-controls="leading-pane"]');

	const initialWidth = await leadingPane.evaluate(
		(element) => element.getBoundingClientRect().width
	);

	await slider.focus();
	await page.keyboard.press('ArrowRight');

	await expect
		.poll(() => leadingPane.evaluate((element) => element.getBoundingClientRect().width))
		.toBeGreaterThan(initialWidth);

	await page.keyboard.press('Tab');

	await expect(slider).not.toBeFocused();
});

test('can handle square brackets in query', async ({ page }) => {
	await page.goto('/find?_q=[test]');
	await expect(page.getByTestId('supersearch').nth(0)).toBeVisible();
});

test('the line height (click area) of links are at least 24px', async ({ page }) => {
	const firstLink = page.locator('a.link').first();
	const lineHeight = await firstLink.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
	expect(lineHeight).toBeGreaterThanOrEqual(24);
});
