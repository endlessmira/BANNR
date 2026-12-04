import type { Project, Size } from './types';

/** The click-through URL a size uses: its own, if set and not empty; otherwise the project's. */
export function sizeLanding(project: Project, size: Size): string {
  const own = size.landingUrl?.trim() ?? '';
  return own !== '' ? own : project.landingUrl;
}

/** The project as one size sees it: landingUrl is that size's click-through URL. Same object if nothing changes. */
export function withSizeLanding(project: Project, size: Size): Project {
  const url = sizeLanding(project, size);
  return url === project.landingUrl ? project : { ...project, landingUrl: url };
}
