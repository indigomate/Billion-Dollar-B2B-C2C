import { Router } from "express";
import { listActiveBlueprints } from "../lib/data-plane";
import { slugify } from "../../seo/origin";
import { PLAYBOOKS } from "../../seo/playbooks";

const router = Router();

router.get("/blueprints", async (_req, res) => {
  const seed = PLAYBOOKS.map((playbook) => ({
    source: "seed" as const,
    slug: playbook.slug,
    title: playbook.h1,
    role_title: playbook.role,
    company_name: playbook.company,
    destination_country: playbook.country,
    industry_track: playbook.industry,
    description_text: playbook.description,
  }));

  try {
    const { items } = await listActiveBlueprints({ limit: 48 });
    const seedSlugs = new Set(seed.map((item) => item.slug));
    const live = items.map((item) => {
      const slug = slugify([item.roleTitle || item.title, item.companyName, item.targetCountry]);
      return {
        source: "live" as const,
        slug,
        title: item.title,
        role_title: item.roleTitle || item.title,
        company_name: item.companyName || "",
        destination_country: item.targetCountry,
        industry_track: item.industryTrack,
        description_text: item.descriptionText || "",
      };
    });
    const extra = live.filter((item) => item.slug && !seedSlugs.has(item.slug));
    res.json({ blueprints: [...seed, ...extra] });
  } catch (err) {
    console.warn("[SEO] live blueprint list skipped:", err);
    res.json({ blueprints: seed });
  }
});

export default router;
