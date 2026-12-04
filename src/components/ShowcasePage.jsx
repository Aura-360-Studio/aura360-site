import ShowcaseClients from './showcase/ShowcaseClients';
import ShowcaseContactSection from './showcase/ShowcaseContactSection';
import ShowcaseFeatures from './showcase/ShowcaseFeatures';
import ShowcaseHero from './showcase/ShowcaseHero';
import ShowcaseHeroAboutTransition from './showcase/ShowcaseHeroAboutTransition';
import ShowcaseResponsiveVideo from './showcase/ShowcaseResponsiveVideo';
import ShowcaseServiceCard from './showcase/ShowcaseServiceCard';
import ShowcaseVideoSection from './showcase/ShowcaseVideoSection';
import { showcaseAssets } from './showcase/showcaseContent';
import useShowcaseFloatingCard from '../hooks/useShowcaseFloatingCard';

// Set to false to revert immediately to the static ShowcaseHero + ShowcaseClients sections.
const ENABLE_HERO_ABOUT_SCROLL_TRANSITION = true;

export default function ShowcasePage() {
  const isFloatingCardHidden = useShowcaseFloatingCard();

  return (
    <main className='showcase-page'>
      <ShowcaseServiceCard isFloatingCardHidden={isFloatingCardHidden} />
      {ENABLE_HERO_ABOUT_SCROLL_TRANSITION ? (
        <ShowcaseHeroAboutTransition />
      ) : (
        <>
          <ShowcaseHero />
          <ShowcaseClients />
        </>
      )}
      <div className='showcase-hero-video-block'>
        <ShowcaseResponsiveVideo
          className='showcase-hero-video'
          desktopSrc={showcaseAssets.demoVideo}
          mobileSrc={showcaseAssets.demoVideoMobile}
          ariaLabel='Aura 360 Studio demo video'
        />
      </div>
      <ShowcaseFeatures />
      <ShowcaseVideoSection />
      <ShowcaseContactSection />
    </main>
  );
}
