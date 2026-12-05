import { expect, test } from "@playwright/test"
import legacyCharacter from "../src/test/jsonExports/v3.json" with { type: "json" }

test.beforeEach(async ({ page }) => {
    await page.addInitScript((character) => {
        localStorage.setItem("characterSheetMode", JSON.stringify("xp"))
        localStorage.setItem(
            "character",
            JSON.stringify({
                ...character,
                id: "",
                attributes: { ...character.attributes, strength: 1 },
                experience: 50,
                merits: [],
                flaws: []
            })
        )
    }, legacyCharacter)
    await page.route("**/api/auth/me", (route) => route.fulfill({ status: 401, json: {} }))
    await page.goto("/sheet")
    const cookieClose = page.getByTestId("cookie-banner-close")
    if (await cookieClose.isVisible()) await cookieClose.click()
})

test("an attribute XP cost stays visible until hover ends", async ({ page }) => {
    const strength = page.getByRole("button", { name: "Strength 2", exact: true })
    const cost = page.getByRole("tooltip").filter({ hasText: /^10 XP$/ })
    await strength.hover()
    await expect(cost).toBeVisible()
    // Let the tooltip's entrance and exit transitions finish without moving the mouse.
    await page.waitForTimeout(450)
    await expect(cost).toBeVisible()

    await page.mouse.move(0, 0)
    await expect(cost).toBeHidden()
})

test("Merit and Flaw pickers show XP costs for catalog entries and Merit levels", async ({
    page
}) => {
    await page.getByRole("button", { name: "Add merit", exact: true }).click()
    const merits = page.getByRole("dialog", { name: "Select a Merit" })
    const search = merits.getByRole("textbox", { name: "Search merits" })
    const tooltip = page.getByRole("tooltip")
    await search.fill("Beautiful")
    await merits.getByRole("option", { name: /^Beautiful/ }).hover()
    await expect(tooltip.filter({ hasText: /^6 XP$/ })).toBeVisible()

    await search.fill("Resources")
    const resources = merits.getByRole("option", { name: /^Resources/ })
    await resources.hover()
    await expect(tooltip.filter({ hasText: /^From 3 XP$/ })).toBeVisible()
    await resources.click()
    await merits.getByRole("button", { name: "Level 2", exact: true }).hover()
    await expect(tooltip.filter({ hasText: /^6 XP$/ })).toBeVisible()
    await merits.locator(".mantine-Modal-close").click()

    await page.getByRole("button", { name: "Add flaw", exact: true }).click()
    const flaws = page.getByRole("dialog", { name: "Select a Flaw" })
    await flaws.getByRole("textbox", { name: "Search flaws" }).fill("Ugly")
    await flaws.getByRole("option", { name: /^Ugly/ }).hover()
    await expect(tooltip.filter({ hasText: /^0 XP$/ })).toBeVisible()
})
