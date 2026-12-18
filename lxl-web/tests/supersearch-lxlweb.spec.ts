// test implentation of supersearch in lxlweb
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.goto('/');
});

test('click input expands dialog', async ({ page }) => {
	const dialog = await page.locator('#hero-search-dialog');
	await expect(dialog).not.toHaveAttribute('open');
	await page.getByTestId('supersearch').click();
	await expect(dialog).toHaveAttribute('open');
});

test('clicking a qualifier pill expands dialog', async ({ page }) => {
	await page.goto(
		'/find?_q=workCategory%3A"saogf%3AFacklitteratur"+&_limit=20&_offset=0&_sort=&_spell=true'
	);
	const dialog = page.locator('#appbar-lg-search-dialog');
	await expect(dialog).not.toHaveAttribute('open');
	await page.getByTestId('supersearch').locator('.atomic').first().click({ force: true });
	await expect(dialog).toHaveAttribute('open');
});

test('clicking the remove link does not expand dialog', async ({ page }) => {
	await page.goto(
		'/find?_q=workCategory%3A"saogf%3AFacklitteratur"+&_limit=20&_offset=0&_sort=&_spell=true'
	);
	const dialog = page.locator('#appbar-lg-search-dialog');
	await expect(dialog).not.toHaveAttribute('open');
	await page
		.getByTestId('supersearch')
		.locator('.lxl-qualifier-remove')
		.first()
		.click({ force: true });
	await expect(dialog).not.toHaveAttribute('open');
});

test('type & enter performs search', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').fill('hej');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL('/find?_q=hej&_limit=20&_offset=0&_sort=&_spell=true&_cursor=3');
});

test('expanded content shows persistant items and results', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').click();
	expect(
		await page.getByRole('dialog').getByLabel('Filter').getByRole('button').count(),
		'persistent items are shown on empty input'
	).toBeGreaterThan(0);
	await expect(
		page.getByRole('dialog').getByLabel('Förslag'),
		'search results are not visible on empty input'
	).toBeHidden();
	await page.getByRole('dialog').getByRole('combobox').fill('hej');

	// wait for /supersearch api response before expecting any results
	await page.waitForResponse(
		(res) => res.url().includes('supersearch?_q=hej') && res.status() === 200
	);
	expect(
		await page.getByRole('dialog').getByLabel('Filter').getByRole('button').count(),
		'persistent items are also shown after typing'
	).toBeGreaterThan(0);
	await expect(
		page.getByRole('dialog').getByLabel('Förslag').getByRole('link'),
		'search results are shown after typing'
	).toHaveCount(5);
	await page.getByRole('dialog').getByRole('combobox').fill('hello');
	await page.waitForResponse(
		(res) => res.url().includes('supersearch?_q=hello') && res.status() === 200
	);
	await expect(
		page.getByRole('dialog').getByLabel('Förslag').getByRole('link'),
		'results are shown if there is an initial query'
	).toHaveCount(5);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await page.waitForURL(/\/[a-z0-9]{15,}$/); // fnurgel route
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('combobox').first()).toContainText(
		'Sök titel, upphovsperson, ämnen...'
	);
	await page.getByTestId('home').click(); // click on home link
	await page.waitForURL('/');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('combobox').first()).toContainText(
		'Sök titel, upphovsperson, ämnen...'
	);
});

test('navigate to suggested resource using keyboard', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').fill('Kallocain');

	await page.waitForResponse(
		(res) => res.url().includes('/supersearch?_q=Kallocain') && res.status() === 200
	);
	await expect(page.getByRole('dialog').getByLabel('Förslag').getByRole('link')).toHaveCount(5);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('resource-page')).toBeVisible();
	await expect(
		page.locator('.supersearch-combobox .cm-focused'),
		'input loses focus when navigating'
	).not.toBeVisible();
});

test('user can jump from first row to bottom by pressing arrow up', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').fill('Kallocain');

	await page.waitForResponse(
		(res) => res.url().includes('/supersearch?_q=Kallocain') && res.status() === 200
	);
	await expect(page.getByRole('dialog').getByRole('rowgroup').getByRole('link')).toHaveCount(5);
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('resource-page')).toBeVisible();
});

test('expanded dialog has "More filters" link', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').click();
	const link = page.getByRole('dialog').getByRole('link', { name: 'Fler filter' });
	await expect(link).toBeVisible();
	await expect(link).toHaveAttribute('href', '/help/filters');
});

test('"More filters" link includes current query', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').fill('vinter');
	const link = page.getByRole('dialog').getByRole('link', { name: 'Fler filter' });
	await expect(link).toHaveAttribute('href', '/help/filters?_q=vinter');
});

test('qualifier keys can be added using the user interface', async ({ page }) => {
	await page.getByTestId('supersearch').getByRole('combobox').click();
	await page
		.getByRole('dialog')
		.getByLabel('Lägg till filter')
		.getByRole('button')
		.getByText('Författare/upphov')
		.first()
		.click();
	await page.waitForResponse(
		(res) => res.url().includes('/supersearch?_q=contributor') && res.status() === 200
	);
	await expect(
		page.getByRole('dialog').getByRole('combobox').locator('.lxl-qualifier')
	).toBeVisible();
	await expect(
		page.getByRole('dialog').getByRole('combobox').locator('.lxl-qualifier'),
		'qualifier value is initially empty but has styling'
	).toContainText('');
	await page.keyboard.press('j');

	await page.waitForResponse(
		(res) => res.url().includes('/supersearch?_q=contributor') && res.status() === 200
	);
	await expect(
		page
			.getByRole('dialog')
			.getByRole('link')
			.filter({ hasText: /Person|Organisation/ }),
		'all suggestions are persons or organizations'
	).toHaveCount(5);
	await expect(page.getByRole('dialog').getByRole('combobox')).toContainText('Författare/upphov');
	await page.getByRole('dialog').getByRole('combobox').pressSequentially('an');

	await page.waitForResponse(
		(res) => res.url().includes('supersearch?_q=contributor%3A%28jan%29') && res.status() === 200
	);
	await expect(
		page
			.getByRole('dialog')
			.getByRole('link')
			.filter({ hasText: /Person|Organisation/ })
			.filter({ hasText: /jan/i }),
		'all suggestions are persons related to the query "jan"'
	).toHaveCount(5);
	await page.getByRole('dialog').locator('.suggestion').first().getByRole('link').click();
	await page.waitForURL('**/find?**');
	expect(page.url()).toContain('contributor');
	await expect(
		page.getByRole('combobox').locator('.lxl-qualifier-key').first(),
		'pill with selected qualifier key exists...'
	).toContainText('Författare/upphov');
	await expect(
		page.getByRole('combobox').locator('.lxl-qualifier-value'),
		'...and the value is related to the previous query'
	).toContainText(/jan/i);
	await page.getByTestId('supersearch').getByRole('combobox').click();
	await page
		.getByRole('dialog')
		.getByLabel('Filter')
		.getByRole('button')
		.getByText(/^språk/i)
		.click();

	await page.keyboard.press('S');
	await page.waitForResponse(
		(res) =>
			res.url().includes('/supersearch?') && res.url().includes('language') && res.status() === 200
	);
	await expect(
		page.getByRole('dialog').locator('.suggestion').getByRole('link').filter({ hasText: 'Språk' }),
		'all suggestions are languages'
	).toHaveCount(5);
	await page.getByRole('dialog').getByRole('combobox').pressSequentially('wahili');
	await page.getByRole('dialog').locator('.suggestion').getByRole('link').first().click();
	await page.waitForURL(/language/);
	expect(page.url()).toContain('contributor');
	expect(page.url(), 'url contains both contributor and language').toContain(
		encodeURIComponent('language')
	);
	await expect(page.getByRole('combobox').locator('.lxl-qualifier-key').first()).toContainText(
		'Författare/upphov'
	);
	await expect(
		page.getByRole('combobox').locator('.lxl-qualifier-key').last(),
		'pills for both contributor and language exists'
	).toContainText('Språk');
	await page.getByTestId('supersearch').getByRole('combobox').click();
	await page.keyboard.press('Home'); // for PCs
	await page.keyboard.press('Meta+ArrowLeft'); // for mac
	await page.getByRole('dialog').getByRole('combobox').pressSequentially(' ');
	await page.keyboard.press('ArrowLeft');
	await page
		.getByRole('dialog')
		.getByLabel('Filter')
		.getByRole('button')
		.getByText(/^ämne/i)
		.click();

	await page.keyboard.press('A');
	await page.waitForResponse(
		(res) =>
			res.url().includes('/supersearch?') && res.url().includes('subject') && res.status() === 200
	);
	await page.getByRole('dialog').locator('.suggestion').getByRole('link').first().click();
	await page.waitForURL(/subject/);
	await expect(
		page.getByRole('combobox').locator('.lxl-qualifier-key').first(),
		'qualifier is added in the beginning if the cursor is placed there'
	).toContainText(/ämne/i);
	await expect(page.getByRole('combobox').locator('.lxl-qualifier-key').nth(1)).toContainText(
		'Författare/upphov'
	);
	await expect(page.getByRole('combobox').locator('.lxl-qualifier-key').last()).toContainText(
		/språk/i
	);
});

test('clear button clears input field', async ({ page }) => {
	await page.getByTestId('supersearch').click();
	await expect(
		page.getByTestId('supersearch').getByLabel('Rensa').last(),
		'Clear button not visible initially'
	).not.toBeVisible();
	await page.getByRole('combobox').last().fill('hello');
	await expect(
		page.getByTestId('supersearch').getByLabel('Rensa').last(),
		'Clear button visible after typing'
	).toBeVisible();
	await page.getByTestId('supersearch').getByLabel('Rensa').last().click();
	await expect(page.getByRole('combobox').last(), 'Clear input after click').toContainText('');
	await page.getByRole('combobox').last().fill('hello');
	await expect(page.getByRole('combobox').last(), 'Can type again after clear').toContainText(
		'hello'
	);
});

test('access filters can be added/removed', async ({ page }) => {
	await page.getByRole('combobox').fill('hej');
	await page.keyboard.press('Enter');
	await page.getByText('Fritt online').click();
	await page.waitForURL('/find?_q=hej+freeOnline');
	await page.waitForLoadState('networkidle');
	await page.getByRole('combobox').first().click();
	await page.getByRole('dialog').getByRole('combobox').getByRole('link').first().click();
	await expect(page, 'user can remove access filters by pressing clear icon').toHaveURL(
		'/find?_q=hej'
	);
	await page.getByText('Fritt online').first().click();
	await expect(page).toHaveURL('/find?_q=hej+freeOnline');
	await expect(page.getByRole('combobox').nth(0)).toContainText('hej Fritt online');

	await page.getByTestId('supersearch').getByRole('combobox').click();
	await page.keyboard.press('Backspace');
	await page.keyboard.press('Backspace');
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('combobox').nth(1)).toHaveText('hej');
});

test('qualifier keys can be added', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByTestId('supersearch').click();
	await page.getByTestId('supersearch').getByText('Författare/upphov').click();
	await expect(page.getByRole('combobox').nth(1)).toContainText('Författare/upphov');
	await page.keyboard.press('a');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+C');
	const clipboardContent = await page.evaluate(() => navigator.clipboard.readText());
	expect(clipboardContent).toBe('contributor:(a)');
});

test('qualifier keys can be added using keyboard only', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.getByTestId('supersearch').getByRole('combobox').first().focus();
	await page.keyboard.press('Alt+ArrowDown');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await page.getByRole('button').getByText('Författare/upphov').nth(1).click();
	await page.waitForResponse((res) => res.url().includes('/supersearch?') && res.status() === 200);
	/*
	// TODO FIX REST OF TEST
	await page.keyboard.press('a');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('b');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('c');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+C');
	const clipboardContent = await page.evaluate(() => navigator.clipboard.readText());
	expect(
		clipboardContent,
		'arrow key navigation works as intended after adding qualifier key'
	).toBe('contributor:(a)b');
	*/
});

test('add qualifier key on empty input', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read']);
	await page.getByRole('combobox').click();
	await page.getByRole('dialog').getByRole('button').getByText('Titel').click();
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('Titel:()');
	await page.keyboard.press('a');
	await page.keyboard.press('ControlOrMeta+A');
	await page.keyboard.press('ControlOrMeta+C');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('title:(a)');
});

test('add qualifier key when selection is at end of string', async ({ page }) => {
	await page.getByRole('combobox').fill('t');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('t');
	await page.getByRole('dialog').getByRole('button').getByText('Titel').click();
	await page.keyboard.press('b');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('Titel:(b)');
});

test('add qualifier key when selection is at start of string', async ({ page }) => {
	await page.getByRole('combobox').fill('s');
	await page.keyboard.press('ArrowLeft');
	await page.getByRole('dialog').getByRole('button').getByText('Språk').click();
	await page.keyboard.press('b');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('language:(b)');
});

test('add qualifier key when selection is in the middle of string', async ({ page }) => {
	await page.getByRole('combobox').fill('1234 a');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('ArrowLeft');
	await page.getByRole('dialog').getByRole('button').getByText('Titel').click();
	await page.keyboard.press('b');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('1234 Titel:(b) a');
});

test('add selected value as qualifier key if both anchor and head is Qualifier or String', async ({
	page
}) => {
	await page.getByRole('combobox').fill('hello world');
	await page.keyboard.press('ControlOrMeta+A');
	await page.getByRole('dialog').getByRole('button').getByText('Titel').click();
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('Titel:(hello world)');
});

test('add qualfier key in group', async ({ page }) => {
	await page.getByRole('combobox').fill('()');
	await page.keyboard.press('ArrowLeft');
	await page.getByRole('dialog').getByRole('button').getByText('Titel').click();
	await page.keyboard.press('a');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('(Titel:(a))');
});

test('add qualfier key after Qualifier or QualifierOuterGroup', async ({ page }) => {
	await page.getByRole('combobox').fill('titel:()');
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('Titel:()');
	await page.getByRole('dialog').getByRole('button').getByText('Ämne').click();
	await expect(page.getByRole('dialog').getByRole('combobox')).toHaveText('Titel:() Ämne:()');
});

test('shallow routing enables controlling expanded state using the history API', async ({
	page
}) => {
	const initialUrl = page.url;
	await page.getByRole('combobox').click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.goBack();
	await expect(page.url).toEqual(initialUrl);
	await expect(page.getByRole('dialog')).not.toBeVisible();
	await page.goForward();
	await expect(page.getByRole('dialog')).toBeVisible();
});

test('qualifier remove buttons are updated when sorting change', async ({ page }) => {
	await page.goto(
		'/find?_q=workCategory%3A"saogf%3AFacklitteratur"+&_limit=20&_offset=0&_sort=&_spell=true'
	);
	const qualifierRemove = await page
		.getByTestId('supersearch')
		.getByRole('link', { name: 'ta bort filter Kategori' });
	await expect(qualifierRemove).not.toHaveAttribute('href', /_sort=_sortKeyByLang\.sv/);
	await page.getByTestId('sort-select').locator('select').selectOption('_sortKeyByLang.sv');
	await page.waitForLoadState('networkidle');
	await expect(qualifierRemove).toHaveAttribute('href', /_sort=_sortKeyByLang\.sv/);
});
