import { FileSaveDialog } from "~/components/FileSavePrompt"
import { createRootRoute } from "@tanstack/react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MantineProvider, Tooltip } from "@mantine/core"
import { Notifications } from "@mantine/notifications"
import { useEffect } from "react"
import posthog, { type PostHogConfig } from "posthog-js"
import { PostHogProvider } from "posthog-js/react"
import DeletedCharacterDraftModal from "~/components/DeletedCharacterDraftModal"
import BrokenSaveModal from "~/components/BrokenSaveModal"
import RouteOutlet from "~/components/RouteOutlet"
import CharacterAutosave from "~/components/CharacterAutosave"
import { CookiesBanner } from "~/components/CookiesBanner"
import { progenyTheme } from "~/theme/theme"
import { QuickNavigator } from "~/components/QuickNavigator"
import NotFoundPage from "~/components/NotFoundPage"
import { removeUtmParametersFromCurrentUrl, resetPostHogIdentity } from "~/utils/analytics"
import { AUTH_UNAUTHORIZED_EVENT, type ApiError } from "~/utils/api"
import {
    isFramelessSyntheticNoise,
    isInjectedWalletNoise,
    isResizeObserverLoopNoise,
    isStaleAssetError,
    type ExceptionListEntry
} from "~/utils/exceptionFilter"
import { getAssetReloadState } from "~/utils/assetPreloadRecovery"
import {
    monitorSupportConversationResources,
    warmSupportConversation
} from "~/utils/supportConversations"
import RecentChangesGate from "~/components/RecentChangesGate"
import { AuthSignInConfirmation } from "~/components/AuthSignInConfirmation"
import { clearAuthSignInSeed } from "~/hooks/useAuth"

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,
            retry: (failureCount, error) => {
                const status = (error as ApiError)?.status
                if (status && status >= 400 && status < 500) {
                    return false
                }

                return failureCount < 1
            },
            refetchOnWindowFocus: false
        }
    }
})

const POSTHOG_CONSENT_RETENTION_DAYS = 180

const posthogTracingHeaders =
    typeof window === "undefined"
        ? []
        : [new URL(import.meta.env.VITE_API_URL?.trim() || "/api", window.location.origin).hostname]
const INVITE_QUERY_PARAM = "coterieInvite"

const stripInviteToken = (value: unknown) => {
    if (typeof value !== "string" || !value.includes(INVITE_QUERY_PARAM)) {
        return value
    }

    try {
        const parsed = new URL(value, window.location.origin)
        parsed.searchParams.delete(INVITE_QUERY_PARAM)
        return `${parsed.origin}${parsed.pathname}${parsed.search}${parsed.hash}`
    } catch {
        return value.replace(/([?&]coterieInvite=)[^&#]+/g, "$1[redacted]")
    }
}

const scrubInviteTokensFromProperties = (properties: Record<string, unknown> | undefined) => {
    if (!properties) {
        return
    }

    for (const key of ["$current_url", "$initial_current_url", "current_url", "url"]) {
        properties[key] = stripInviteToken(properties[key])
    }
}

const posthogOptions: Partial<PostHogConfig> = {
    api_host: "https://info.odin-matthias.com",
    ui_host: "https://eu.posthog.com",
    defaults: "2025-05-24",
    // Only retain discovery/utility interactions without dedicated analytics events.
    // Mark the control itself, never a whole editor, to avoid capturing every pip.
    autocapture: {
        css_selector_allowlist: ["[data-analytics-autocapture]"],
        dom_event_allowlist: ["click", "change", "submit"]
    },
    capture_exceptions: true,
    cookieless_mode: "on_reject",
    cookie_expiration: POSTHOG_CONSENT_RETENTION_DAYS,
    opt_out_capturing_persistence_type: "cookie",
    tracing_headers: posthogTracingHeaders,
    before_send: (event) => {
        // The SDK schedules its initial pageview after init returns. Clean the URL
        // only after it has assembled campaign and referrer properties.
        if (event?.event === "$pageview") {
            removeUtmParametersFromCurrentUrl()
        }

        scrubInviteTokensFromProperties(event?.properties)

        if (event && event.event === "$exception") {
            const exceptionList = event.properties?.$exception_list
            const exceptionListEntry: ExceptionListEntry | undefined = Array.isArray(exceptionList)
                ? exceptionList[0]
                : undefined
            const exceptionType = event.properties?.$exception_type ?? exceptionListEntry?.type
            const exceptionMessage =
                event.properties?.$exception_message ?? exceptionListEntry?.value
            const exceptionValue =
                exceptionListEntry?.value ?? event.properties?.$exception_values?.[0]

            if (
                exceptionType === "CustomEvent" ||
                (typeof exceptionValue === "string" && exceptionValue.includes("CustomEvent"))
            ) {
                return null
            }

            if (
                exceptionType === "NotFoundError" &&
                typeof exceptionMessage === "string" &&
                exceptionMessage.includes("removeChild") &&
                exceptionMessage.includes("not a child of this node")
            ) {
                return null
            }

            // Keep asset-load failures visible and group them by the recovery
            // action actually taken. Requesting a reload does not prove recovery.
            if (isStaleAssetError(exceptionValue, exceptionMessage)) {
                event.properties = event.properties || {}
                const state = getAssetReloadState()
                event.properties.$exception_fingerprint = `asset-preload:${state}`
                event.properties.asset_reload_state = state
            }

            if (isFramelessSyntheticNoise(exceptionListEntry)) {
                return null
            }

            if (isResizeObserverLoopNoise(exceptionValue, exceptionMessage)) {
                return null
            }

            if (isInjectedWalletNoise(exceptionValue, exceptionMessage)) {
                return null
            }
        }
        return event
    }
}

// Restore persisted consent before children such as CookiesBanner read the PostHog client.
monitorSupportConversationResources()
if (import.meta.env.VITE_PUBLIC_POSTHOG_KEY) {
    posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_KEY, posthogOptions)
}
warmSupportConversation()

const AuthUnauthorizedHandler = () => {
    useEffect(() => {
        const handleUnauthorized = () => {
            const wasAuthenticated = Boolean(queryClient.getQueryData(["auth", "me"]))
            queryClient.setQueryData(["auth", "me"], null)
            // Drop the sign-in seed so an expired session isn't re-seeded on reload.
            clearAuthSignInSeed()
            queryClient.removeQueries({ queryKey: ["characters"] })
            queryClient.removeQueries({ queryKey: ["coteries"] })
            queryClient.removeQueries({ queryKey: ["shares"] })
            queryClient.removeQueries({ queryKey: ["user", "preferences"] })

            // Anonymous /auth/me requests normally return 401. Resetting PostHog for those
            // destroys the loaded Support config and stops its remote-config loader.
            if (wasAuthenticated) {
                try {
                    resetPostHogIdentity()
                } catch (error) {
                    console.warn("PostHog reset failed:", error)
                }
            }
        }

        window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
        return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    }, [])

    return null
}

export const Route = createRootRoute({
    notFoundComponent: NotFoundPage,
    component: () => (
        <QueryClientProvider client={queryClient}>
            <PostHogProvider client={posthog}>
                <MantineProvider theme={progenyTheme} forceColorScheme="dark">
                    {/* One delay group for every tooltip: the first one waits, neighbours
                        open instantly while one is showing (Mantine's data-instant). */}
                    <Tooltip.Group openDelay={350} closeDelay={90}>
                        <Notifications
                            position="bottom-center"
                            zIndex={3000}
                            containerWidth={420}
                        />
                        <FileSaveDialog />
                        <AuthUnauthorizedHandler />
                        <AuthSignInConfirmation />
                        <CharacterAutosave />
                        <BrokenSaveModal />
                        <DeletedCharacterDraftModal />
                        <CookiesBanner />
                        <RecentChangesGate />
                        <QuickNavigator />
                        <RouteOutlet />
                    </Tooltip.Group>
                </MantineProvider>
            </PostHogProvider>
        </QueryClientProvider>
    )
})
