import librisLogo from '#lib/assets/img/libris-logo.svg';
import kbLogo from '#lib/assets/img/kb_logo_black.svg';

export interface SiteLogo {
	src: string;
	class: string;
	width: number;
	height: number;
}

const SITE_LOGOS: Record<string, SiteLogo> = {
	libris: {
		src: librisLogo,
		class: 'mb-1.5 h-6.5 sm:h-8.5 sm:mb-0.5 sm:pb-1 2xl:h-10.75',
		width: 66,
		height: 75
	},
	kb: {
		src: kbLogo,
		class: 'h-8.5 mr-0.5 sm:mr-0.5 sm:h-10.5 2xl:mr-1.5 2xl:h-12.75',
		width: 400,
		height: 400
	}
};

export function getSiteLogo(name: string | undefined): SiteLogo | undefined {
	return name && Object.hasOwn(SITE_LOGOS, name) ? SITE_LOGOS[name] : undefined;
}
