import { createFileRoute } from "@tanstack/react-router"
import { Suspense } from "react"
import { RouteFallback } from "~/components/ui/RouteFallback"
import RenderProfiler from "~/components/RenderProfiler"
import FeaturesPage from "~/pages/LazyFeaturesPage"

export const Route = createFileRoute("/features/homebrew")({
    component: HomebrewFeatureGuide
})

function HomebrewFeatureGuide() {
    return (
        <RenderProfiler id="HomebrewFeatureGuide">
            <Suspense fallback={<RouteFallback />}>
                <FeaturesPage pageId="homebrew" />
            </Suspense>
        </RenderProfiler>
    )
}
