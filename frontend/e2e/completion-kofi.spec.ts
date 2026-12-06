import { expect, test } from "@playwright/test"

const supportUrl = "https://ko-fi.com/odin_dev"

test.beforeEach(async ({ context, page }) => {
    await context.route(supportUrl, (route) => route.fulfill({ body: "Ko-fi page" }))
    await page.route("**/api/auth/me", (route) =>
        route.fulfill({ status: 401, json: { error: "Unauthorized" } })
    )
    await page.goto("/create#final")
    await page.getByTestId("cookie-banner-close").click()
})

test("plays the decorative fountain before following the support link", async ({ page }) => {
    const link = page.getByRole("link", { name: /Support on Ko-Fi/ })
    await expect(link).toHaveAttribute("href", supportUrl)
    await link.click()

    await expect(page.getByTestId("kofi-heart-fountain")).toHaveAttribute("aria-hidden", "true")
    await expect(page).toHaveURL(/#final$/)
    await expect(page).toHaveURL(supportUrl)
})

test("keyboard users can follow the link", async ({ page }) => {
    const link = page.getByRole("link", { name: /Support on Ko-Fi/ })
    await link.focus()
    await expect(link).toBeFocused()
    await link.press("Enter")
    await expect(page).toHaveURL(supportUrl)
})

test("reduced motion follows the link without waiting for the fountain", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now() + 100))
    await page.getByRole("link", { name: /Support on Ko-Fi/ }).click()
    await expect(page).toHaveURL(supportUrl)
})

test("the browser can still open the link in a new tab", async ({ context, page }) => {
    const [tab] = await Promise.all([
        context.waitForEvent("page"),
        page.getByRole("link", { name: /Support on Ko-Fi/ }).click({
            modifiers: ["ControlOrMeta"]
        })
    ])
    await expect(tab).toHaveURL(supportUrl)
    await expect(page).toHaveURL(/#final$/)
    await expect(page.getByTestId("kofi-heart-fountain")).toHaveCount(0)
})
