import { expect, test } from "@playwright/test"

test("opening the completed character navigates once without reloading the sheet", async ({
    page
}) => {
    test.slow()
    await page.route("**/api/auth/me", (route) =>
        route.fulfill({ status: 401, json: { error: "Unauthorized" } })
    )
    await page.goto("/create#final")
    await page.getByTestId("cookie-banner-close").click()
    const sheetRequests: string[] = []
    page.on("request", (request) => {
        if (request.isNavigationRequest() && new URL(request.url()).pathname === "/sheet") {
            sheetRequests.push(request.url())
        }
    })
    await page.getByRole("button", { name: /Play this character right away/ }).click()
    await expect(page.getByRole("button", { name: "Open character sheet menu" })).toBeVisible({
        timeout: 45_000
    })
    expect(sheetRequests).toHaveLength(1)
    const navigationType = await page.evaluate(
        () => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).type
    )
    expect(navigationType).toBe("navigate")
})
