import logo from './assets/shared/branding/logo.png'
import { PEOPLE_ART } from './assets/ages/people'
import warriorMini from './assets/ages/origins/units/warrior.png'
import spearMini from './assets/ages/origins/units/spear.png'
import slingerMini from './assets/ages/origins/units/slinger.png'
import archerMini from './assets/ages/origins/units/archer.png'
import cavalryMini from './assets/ages/bronzeIron/units/cavalry.png'
import warElephantMini from './assets/ages/classical/units/warElephant.png'
import firstWarsArt from './assets/ages/origins/campaigns/dawn/cover.png'
import bronzeEmpiresArt from './assets/ages/bronzeIron/campaigns/firstcities/cover.png'

import fireArt from './assets/ages/origins/technology/fire.svg'
import archeryArt from './assets/ages/origins/technology/archery.svg'
import wheelArt from './assets/ages/origins/technology/wheel.svg'
import agricultureArt from './assets/ages/origins/technology/agriculture.svg'
import domesticationArt from './assets/ages/origins/technology/domestication.svg'
import writingArt from './assets/ages/origins/technology/writing.svg'
import copperArt from './assets/ages/origins/technology/copper.svg'
import bronzeArt from './assets/ages/bronzeIron/technology/bronze.svg'
import irrigationArt from './assets/ages/origins/technology/irrigation.svg'
import organizationArt from './assets/ages/bronzeIron/technology/organization.svg'
import roadsArt from './assets/ages/bronzeIron/technology/roads.svg'
import fortificationArt from './assets/ages/bronzeIron/technology/fortification.svg'

import ironArt from './assets/ages/bronzeIron/technology/iron.svg'
import metallurgyArt from './assets/ages/medieval/technology/metallurgy.svg'
import gunpowderArt from './assets/ages/medieval/technology/gunpowder.svg'
import firearmsArt from './assets/ages/renaissance/technology/firearms.svg'
import industrialArt from './assets/ages/industrialAge/technology/industrial.svg'
import machinegunArt from './assets/ages/worldWars/technology/machinegun.svg'
import ballisticsArt from './assets/ages/worldWars/technology/ballistics.svg'
import rocketryArt from './assets/ages/modernAge/technology/rocketry.svg'

import bronzeArmorArt from './assets/ages/bronzeIron/artifacts/icons/bronzeArmor.svg'
import edgedProjectilesArt from './assets/ages/origins/artifacts/icons/edgedProjectiles.svg'
import bronzeEdgesArt from './assets/ages/bronzeIron/artifacts/icons/bronzeEdges.svg'
import spearheadsArt from './assets/ages/bronzeIron/artifacts/icons/spearheads.svg'
import slingPouchArt from './assets/ages/origins/artifacts/icons/slingPouch.svg'
import leatherLamellarArt from './assets/ages/origins/artifacts/icons/leatherLamellar.svg'
import stoneAxeGripArt from './assets/ages/origins/artifacts/icons/stoneAxeGrip.svg'
import boneCharmArt from './assets/ages/origins/artifacts/icons/boneCharm.svg'
import warStandardArt from './assets/ages/classical/artifacts/icons/warStandard.svg'
import ptolemaicCoinArt from './assets/ages/classical/artifacts/icons/ptolemaicCoin.svg'
import bicorneArt from './assets/ages/revolution/artifacts/icons/bicorne.svg'

import age1LeatherCard from './assets/ages/origins/artifacts/cards/leatherLamellar.png'
import age1AxeCard from './assets/ages/origins/artifacts/cards/stoneAxeGrip.png'
import age1BoneCard from './assets/ages/origins/artifacts/cards/boneCharm.png'
import age1BronzeArmorCard from './assets/ages/bronzeIron/artifacts/cards/bronzeArmor.png'
import age1BronzeEdgesCard from './assets/ages/bronzeIron/artifacts/cards/bronzeEdges.png'
import age1SpearheadsCard from './assets/ages/bronzeIron/artifacts/cards/spearheads.png'
import age1ProjectilesCard from './assets/ages/origins/artifacts/cards/edgedProjectiles.png'
import age1SlingCard from './assets/ages/origins/artifacts/cards/slingPouch.png'

export const ASSETS = {
  logo,
  people: PEOPLE_ART,
  units: {
    warrior: warriorMini,
    spear: spearMini,
    slinger: slingerMini,
    archer: archerMini,
    hunterBand: archerMini,
    cavalry: cavalryMini,
    warElephant: warElephantMini,
  },
  tech: {
    fire:fireArt, archery:archeryArt, wheel:wheelArt, agriculture:agricultureArt, domestication:domesticationArt,
    writing:writingArt, copper:copperArt, bronze:bronzeArt, irrigation:irrigationArt, organization:organizationArt,
    roads:roadsArt, fortification:fortificationArt, iron:ironArt, metallurgy:metallurgyArt, gunpowder:gunpowderArt,
    firearms:firearmsArt, industrial:industrialArt, machinegun:machinegunArt, ballistics:ballisticsArt, rocketry:rocketryArt,
  },
  campaigns: { firstWars:firstWarsArt, bronzeEmpires:bronzeEmpiresArt },
  items: {
    bronzeArmor:bronzeArmorArt, bronzeEdges:bronzeEdgesArt, spearheads:spearheadsArt, edgedProjectiles:edgedProjectilesArt, slingPouch:slingPouchArt,
    leatherLamellar:leatherLamellarArt, stoneAxeGrip:stoneAxeGripArt, boneCharm:boneCharmArt, warStandard:warStandardArt, ptolemaicCoin:ptolemaicCoinArt, bicorne:bicorneArt,
  },
  artifactCards:{leatherLamellar:age1LeatherCard,stoneAxeGrip:age1AxeCard,boneCharm:age1BoneCard,bronzeArmor:age1BronzeArmorCard,bronzeEdges:age1BronzeEdgesCard,spearheads:age1SpearheadsCard,edgedProjectiles:age1ProjectilesCard,slingPouch:age1SlingCard},
  commandCards:{rally:cmdRallyAge1,focus:cmdFocusAge1,reinforce:cmdReinforceAge1,special:cmdSpecialAge1},
  statIcons:{health:statHealthAge1,damage:statDamageAge1,armor:statArmorAge1,speed:statSpeedAge1,range:statRangeAge1}
}

// v0.13 reusable UI asset library
import uiCoin from './assets/shared/ui-kit/icon-coin.svg'
import uiXp from './assets/shared/ui-kit/icon-xp.svg'
import uiTp from './assets/shared/ui-kit/icon-tp.svg'
import uiTrophy from './assets/shared/ui-kit/icon-trophy.svg'
import uiCampaign from './assets/shared/ui-kit/icon-campaign.svg'
import uiArtifacts from './assets/shared/ui-kit/icon-artifacts.svg'
import uiPeople from './assets/shared/ui-kit/icon-people.svg'
import uiArmies from './assets/shared/ui-kit/icon-armies.svg'
import uiTechnology from './assets/shared/ui-kit/icon-technology.svg'
import uiStore from './assets/shared/ui-kit/icon-store.svg'
import uiCampaignActive from './assets/shared/ui-kit/icon-campaign-active.svg'
import uiArtifactsActive from './assets/shared/ui-kit/icon-artifacts-active.svg'
import uiPeopleActive from './assets/shared/ui-kit/icon-people-active.svg'
import uiArmiesActive from './assets/shared/ui-kit/icon-armies-active.svg'
import uiTechnologyActive from './assets/shared/ui-kit/icon-technology-active.svg'
import uiStoreActive from './assets/shared/ui-kit/icon-store-active.svg'
import uiLock from './assets/shared/ui-kit/icon-lock.svg'
import uiStar from './assets/shared/ui-kit/icon-star.svg'
import uiArrowLeft from './assets/shared/ui-kit/icon-arrow-left.svg'
import uiArrowRight from './assets/shared/ui-kit/icon-arrow-right.svg'
import uiClose from './assets/shared/ui-kit/icon-close.svg'

import uiItemSlotEpic from './assets/shared/ui-kit/item-slot-epic.svg'
import uiItemSlotRare from './assets/shared/ui-kit/item-slot-rare.svg'
import uiItemSlotCommon from './assets/shared/ui-kit/item-slot-common.svg'
import uiItemSlotLegend from './assets/shared/ui-kit/item-slot-legend.svg'
import uiUpgradeReady from './assets/shared/ui-kit/upgrade-ready.svg'
import uiChestBronze from './assets/shared/ui-kit/chest-bronze.svg'
import uiChestBlue from './assets/shared/ui-kit/chest-blue.svg'
import uiChestPurple from './assets/shared/ui-kit/chest-purple.svg'
import uiChestGold from './assets/shared/ui-kit/chest-gold.svg'

import cmdRallyAge1 from './assets/ages/origins/commands/rally.png'
import cmdFocusAge1 from './assets/ages/origins/commands/focus.png'
import cmdReinforceAge1 from './assets/ages/origins/commands/reinforce.png'
import cmdSpecialAge1 from './assets/ages/origins/commands/special.png'
import statHealthAge1 from './assets/ages/origins/ui/stat-health.svg'
import statDamageAge1 from './assets/ages/origins/ui/stat-damage.svg'
import statArmorAge1 from './assets/ages/origins/ui/stat-armor.svg'
import statSpeedAge1 from './assets/ages/origins/ui/stat-speed.svg'
import statRangeAge1 from './assets/ages/origins/ui/stat-range.svg'

ASSETS.ui = {
  coin:uiCoin, xp:uiXp, tp:uiTp, trophy:uiTrophy,
  campaign:uiCampaign, artifacts:uiArtifacts, people:uiPeople, armies:uiArmies, technology:uiTechnology, store:uiStore,
  campaignActive:uiCampaignActive, artifactsActive:uiArtifactsActive, peopleActive:uiPeopleActive, armiesActive:uiArmiesActive, technologyActive:uiTechnologyActive, storeActive:uiStoreActive,
  lock:uiLock, star:uiStar, arrowLeft:uiArrowLeft, arrowRight:uiArrowRight, close:uiClose,
  itemSlotEpic:uiItemSlotEpic, itemSlotRare:uiItemSlotRare, itemSlotCommon:uiItemSlotCommon, itemSlotLegend:uiItemSlotLegend, upgradeReady:uiUpgradeReady, chestBronze:uiChestBronze, chestBlue:uiChestBlue, chestPurple:uiChestPurple, chestGold:uiChestGold,
}
