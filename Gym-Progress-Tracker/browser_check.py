"""Run against an empty, local Liftrook database with Playwright for Python."""
import json, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = "http://127.0.0.1:8787"
secret = Path(".dev.vars").read_text().strip().split("=", 1)[1]
errors = []
session_name = "Offline QA "+str(time.time_ns())

# Record script and console errors without exposing form values.
def console(message):
    if message.type == "error":
        errors.append(message.text)

# Fail on uncaught exceptions.
def page_error(error):
    errors.append(str(error))

# Tap a command by its stable identifier.
def tap(page, action):
    page.locator('[data-act="'+action+'"]:visible').first.click()

# Load the app and sign in with the local development password.
def login(context):
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on("console", console)
    page.on("pageerror", page_error)
    page.goto(base)
    page.evaluate("navigator.serviceWorker.ready")
    tap(page,"account")
    page.fill('[name="password"]',secret)
    page.click('#login button')
    expect(page.locator('.account')).to_have_text("Synced",timeout=18000)
    return page

# Check layout and save an image for review.
def shot(page, name):
    page.wait_for_timeout(320)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
    page.screenshot(path=".impeccable/review/"+name+".png",full_page=True)

# Test an offline workout, two devices, edits, routines, custom exercises and export.
def run(p):
    chrome = p.chromium.launch()
    webkit = p.webkit.launch()
    phone = chrome.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    pc = webkit.new_context(viewport={"width":1366,"height":900})
    a = login(phone)
    b = login(pc)
    print("Authenticated Chromium and WebKit")
    phone.set_offline(True)
    a.reload()
    a.get_by_label("Start Push",exact=True).click()
    a.fill('[name="name"]',session_name)
    a.locator('[name="kg"]').first.fill("65")
    a.locator('[name="reps"]').first.fill("8")
    tap(a,"done")
    tap(a,"timer")
    tap(a,"pause")
    tap(a,"extra")
    tap(a,"stop")
    tap(a,"set")
    a.locator('[name="reps"]').nth(1).fill("6")
    shot(a,"session")
    a.reload()
    tap(a,"start")
    expect(a.locator('[name="reps"]').nth(1)).to_have_value("6")
    tap(a,"finish")
    a.reload()
    tap(a,"Progress")
    expect(a.locator(".pr").first).to_contain_text("65 kg")
    print("Offline reload, draft recovery, timer and record passed")
    phone.set_offline(False)
    expect(a.locator('.account')).to_have_text("Synced",timeout=18000)
    tap(b,"History")
    b.locator('.record').filter(has_text=session_name).first.wait_for(timeout=30000)
    b.fill("#history",session_name)
    tap(b,"edit")
    b.locator('[name="kg"]').first.fill("70")
    tap(b,"finish")
    tap(b,"Progress")
    expect(b.locator('.pr').first).to_contain_text("70 kg")
    shot(b,"progress")
    expect(a.locator('.pr').first).to_contain_text("70 kg",timeout=30000)
    print("Bidirectional sync and edit passed")
    tap(a,"settings")
    a.select_option('#unit','lb')
    a.select_option('#theme','Light')
    tap(a,"close")
    expect(a.locator('.pr').first).to_contain_text("154.32 lb")
    tap(a,"Body")
    tap(a,"measure")
    a.fill('[name="Weight"]','180')
    a.fill('[name="Waist"]','82')
    a.click('#bodyForm button')
    expect(a.locator('#point')).to_contain_text("180 lb")
    shot(a,"body")
    tap(a,"Routines")
    tap(a,"routine")
    a.fill('[name="routineName"]',"QA routine")
    tap(a,"pick")
    a.fill('#query',"QA curl")
    tap(a,"custom")
    a.click('#customForm button')
    a.click('#routineForm button.primary')
    a.get_by_label('Start QA routine',exact=True).first.click()
    expect(a.locator('main')).to_contain_text("QA curl")
    tap(a,"discard")
    tap(a,"delete")
    tap(a,"settings")
    with a.expect_download() as result:
        tap(a,"export")
    data=json.loads(result.value.path().read_text())
    assert data["workouts"] and data["body"] and data["customExercises"]
    print("Settings, export, measurements and custom routine passed")
    assert not errors, errors
    chrome.close()
    webkit.close()

with sync_playwright() as playwright:
    try:
        run(playwright)
    finally:
        print("Browser errors:",errors)
