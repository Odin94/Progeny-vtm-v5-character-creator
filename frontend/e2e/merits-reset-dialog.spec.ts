import { expect, test } from "@playwright/test"

test.use({
    viewport: { width: 1800, height: 900 },
    reducedMotion: "reduce",
    launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }
})

test("opening either point reset dialog keeps the merits picker in place", async ({ page }) => {
    await page.route("**/api/auth/me", (route) =>
        route.fulfill({ status: 401, json: { error: "Unauthorized" } })
    )
    await page.goto("/create#merits")
    await page.getByTestId("cookie-banner-close").click()
    // Reserve a classic scrollbar gutter where the host would otherwise use overlay scrollbars.
    await page.addStyleTag({
        content: `
            html, body { scrollbar-width: auto; scrollbar-color: auto; }
            html { overflow-y: scroll; }
            html::-webkit-scrollbar { width: 17px; }
        `
    })
    expect(
        await page.evaluate(() => innerWidth - document.documentElement.clientWidth)
    ).toBeGreaterThan(0)

    const budget = page.getByRole("group", { name: "Point budget" })
    for (const [label, title] of [
        ["Reset advantage points", "Reset Advantages?"],
        ["Reset flaw points", "Reset Flaws?"]
    ]) {
        const before = await budget.boundingBox()
        await page.getByRole("button", { name: label, exact: true }).click()
        const dialog = page.getByRole("dialog").filter({ hasText: title })
        await expect(dialog).toBeVisible()
        await expect.poll(() => budget.boundingBox()).toEqual(before)
        await dialog.getByRole("button", { name: "Cancel", exact: true }).click()
        await expect(dialog).toBeHidden()
        await expect.poll(() => budget.boundingBox()).toEqual(before)
    }
})
