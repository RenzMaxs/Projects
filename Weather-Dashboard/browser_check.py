"""Optional interaction tests. Start the local server before running."""
from playwright.sync_api import sync_playwright, expect

URL = 'http://127.0.0.1:8000/'


# Test the real controls in an isolated browser tab.
def exercise(browser, width):
    page = browser.new_page(viewport={'width':width,'height':900})
    errors = []
    page.on('pageerror', errors.append)
    page.goto(URL)
    page.wait_for_function('window.__ready')
    expect(page.locator('h1')).to_contain_text('Manila')
    page.keyboard.press('/')
    page.keyboard.type('Palawan')
    page.keyboard.press('Enter')
    expect(page.locator('h1')).to_contain_text('Puerto Princesa')
    page.locator('[data-span="72"]').click()
    page.locator('#hourly').click()
    expect(page.locator('tbody tr')).to_have_count(72)
    page.keyboard.press('Escape')
    page.locator('#lang').click()
    expect(page.locator('html')).to_have_attribute('lang','fil')
    for view in ('trends','alerts','accuracy','overview'):
        page.locator(f'nav [href="?view={view}"]').click()
        expect(page.locator('nav [aria-current]')).to_have_attribute('href','?view='+view)
        if view=='trends':
            page.locator('[data-span="7"]').click()
            expect(page.locator('.history rect')).to_have_count(7)
        if view=='accuracy':
            page.locator('#method').click()
            expect(page.locator('#content')).to_contain_text('ERA5')
            page.locator('#close').click()
        if view=='alerts':
            expect(page.locator('.signal')).to_have_count(4)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.select_option('#layer', 'wind')
    expect(page.locator('.pin').first).to_contain_text('km/h')
    page.click('#expand')
    page.click('#in')
    page.click('#reset')
    page.keyboard.press('Escape')
    page.click('#depth')
    expect(page.locator('#depth')).to_have_attribute('aria-pressed','true',timeout=15000)
    page.click('#flat')
    expect(page.locator('canvas')).to_have_count(0)
    page.locator('[data-city="0"].pin').click()
    expect(page.locator('h1')).to_contain_text('Manila')
    page.locator('#sources').click()
    expect(page.locator('dialog')).to_contain_text('Open-Meteo')
    page.keyboard.press('Escape')
    page.locator('#updated').click()
    expect(page.locator('#info')).to_contain_text('PAGASA')
    assert not errors, errors
    page.close()
    print('Controls OK', browser.browser_type.name, width, flush=True)


if __name__ == '__main__':
    with sync_playwright() as driver:
        for engine in (driver.chromium, driver.webkit):
            instance = engine.launch()
            for size in (1440,390):
                exercise(instance,size)
            instance.close()
