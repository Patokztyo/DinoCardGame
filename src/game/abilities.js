export const ABILITIES = {
  productionOnKill: {
    onKill: (ctx) => produce(ctx.owner, "metal", 2),
  },
  pielGruesa: {
    modifyDamageTaken: (ctx, dmg) => dmg * 0.9,
  },
  mordidaAturdidora: {
    onHit: (ctx) => chance(0.5) && stun(ctx.target, 1),
  },
};