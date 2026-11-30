import type {MartialActor} from './MartialProgress';
import type {WeaponInstance,WeaponStack} from './WeaponInstances';
import type { DivinePowerSave } from './DivinePowerLedger';
import type { CombatHealthSave } from './CombatRecovery';
import type { WestTreasureId } from './WestTreasureCatalog';
import type { CultivationSave, SpiritualRootId, TechniqueId } from '../systems/CultivationTypes';
import type { TribulationSave } from './TribulationSystem';

export type NPCAction = 'idle'|'travel'|'rest'|'cultivate'|'gather'|'eat'|'socialize'|'trade'|'guard'|'flee'|'fight'|'farm'|'work'|'patrol'|'shop'|'recruit'|'mission'|'teach'|'commission';
export type NPCProfession = 'tu_si'|'dan_su'|'thuong_nhan'|'duoc_su'|'ho_ve'|'dan_thuong'|'tho_re'|'nong_dan';
export type PopulationRole='commoner'|'low_disciple'|'elder'|'sect_leader'|'merchant'|'tavern_staff'|'city_guard'|'repair_worker'|'hunter'|'herb_gatherer'|'quest_clerk'|'independent_cultivator';
export type NPCAuthorityRole='city_master'|'sect_leader'|'elder'|'city_guard';
export type Personality = 'điềm tĩnh'|'tham vọng'|'hào sảng'|'cẩn trọng'|'hiếu kỳ'|'cô độc'|'nhân hậu'|'thực tế';
export type NPCItemStack = WeaponStack;
export interface NPCMemory { day:number; text:string; kind:string; sourceId?:string; knownThrough?:string; otherId?:string; itemId?:string; }
export interface NPCAIProfile {seed:number;origin:string;familyCircumstance:string;socialClass:'bần hàn'|'bình dân'|'khá giả';axes:{diligence:number;courage:number;ambition:number;generosity:number;sociability:number;caution:number;discipline:number};}
export interface NPCAIDecision {at:number;action:NPCAction;reason:string;scores:Array<{action:NPCAction;score:number}>;}
export interface NPCKnownFact {id:string;kind:string;sourceId:string;knownThrough:'direct'|'heavenly-board'|'witnessed'|'told';day:number;minute:number;itemId?:string;otherId?:string;}
export interface NPCCausalOpinion {id:string;kind:string;sourceIds:string[];description:string;day:number;minute:number;}
export type HeavenlyAlignment='thuan_thien'|'vo_vi'|'nghich_thien';
export interface HeavenlyCause {sourceId:string;type:string;impact:number;day:number;minute:number;description:string;parentSourceId?:string;}
export interface HeavenlyDisposition {alignment:HeavenlyAlignment;trust:number;resentment:number;independence:number;lastChangeAt:number;aware:boolean;causes:HeavenlyCause[];appliedIds:string[];}
export interface FlyingSwordSave {
  mode:'FlyingSword'; sword:string; eligibleAtLaunch:boolean;
  launch:{x:number;y:number}; goal?:{x:number;y:number}; landing?:{x:number;y:number}|null;
  route:{x:number;y:number}[]; altitude:number; phase:string; heading:'up'|'down'|'left'|'right';
  phaseMs:number; total:number; speed:number; wait:number;
  landingHeight?:number; goalAction?:NPCAction; urgent?:boolean; manual?:boolean; landRequested?:boolean; emergency?:boolean; lifting?:boolean; fast?:boolean;
}
export interface SkyStepSave {
  mode:'SkyStep';
  phase:'cast'|'vanish'|'travel'|'arrive'|'recover';
  from:{x:number;y:number}; landing:{x:number;y:number}; goal:{x:number;y:number};
  elapsed:number; manual:boolean; heading:'up'|'down'|'left'|'right';
}
export interface MarketVisitSave {
  shopId:string; side:'buy'|'sell'; itemId:TradeItemId; count:number; expiresAt:number;
  repaths?:number; avoidSlot?:{x:number;y:number}; longJourney?:boolean;
}
export interface SimNPC {
  meditationBreakUntil?:number;
  monsterAfflictions?:{rootUntil?:number;rootGuardUntil?:number;poison?:{until:number;next:number;sourceId:string}};
  westPoison?:number;
  wallLevel?:1;
  tribulation?:TribulationSave; tribulationAttempts?:number; manualMeditation?:boolean; meditationBlockedUntil?:number;
  meditationSpot?:{x:number;y:number};
  marketVisit?:MarketVisitSave; marketRetryAt?:number;
  flight?:FlyingSwordSave; flightCooldown?:number;
  skyStep?:SkyStepSave; skyStepCooldown?:number;
  martial?:MartialActor['martial']; martialDurability?:Record<string,number>; equippedWeaponInstance?:string|null;
  personalGoal?:{id:string;label:string;action:NPCAction;bonus:number}; minor?:boolean; vocation?:string;
  id:string; name:string; age:number; lifespan:number; gender:'nam'|'nữ'; appearance:'cultivator'|'steward';
  x:number; y:number; realmIndex:number; realmLevel:number; xp:number; spiritualRoot:SpiritualRootId; technique:TechniqueId;
  techniqueMastery:Record<TechniqueId,number>; techniqueProgress:Record<TechniqueId,number>;
  hp:number; mp:number; personality:Personality; ambition:string; hunger:number; fatigue:number; mood:number;
  spiritStones:number; inventory:NPCItemStack[]; profession:NPCProfession; faction:string; relationships:Record<string,number>;
  shortGoal:string; longGoal:string; action:NPCAction; goalAction:NPCAction; actionTarget:{x:number;y:number}; actionProgress:number; actionCooldown:number;
  schedule:{hour:number; action:NPCAction}[]; memories:NPCMemory[]; marked:boolean; alive:boolean; skills?:string[]; ascended?:boolean;
  homeId?:string; home?:{x:number;y:number}; employerId?:string; safety:number; traits:Record<string,number>; lastTradeAt?:number; decisionSlot?:string;
  assignedCommissionId?:string|null; lastCommissionBoardVisitDay?:number;
  combatTalentTier?:number; talent?:number; sectRank?:SectRank; mentorId?:string|null; loyalty?:number; merit?:number; sectCooldownDay?:number; assignedMissionId?:string|null; equippedWeapon?:string|null; deathCause?:string; notoriety?:number; grudges?:Record<string,number>; visualStyleId?:string; visualParts?:{bodyId:string;faceId:string;hairId:string;hairColorId:string;outfitId:string;accessoryIds:string[]}; heavenlyDisposition?:HeavenlyDisposition; knownFacts?:NPCKnownFact[]; causalOpinions?:NPCCausalOpinion[];
  socialNeed?:number; foodSearchAfter?:number; livingMentorDay?:number; timberSourceId?:string; faunaEvadeUntil?:number;
  aiProfile?:NPCAIProfile; aiDecision?:NPCAIDecision; populationRole?:PopulationRole; populationDuty?:string; authorityRole?:NPCAuthorityRole; authorityScope?:'city'|'sect';
  spawnRegionId?:string;workplaceId?:string;stallId?:string;guardPostId?:string;workPosition?:{x:number;y:number};patrolPoints?:{x:number;y:number}[];patrolIndex?:number;pathBlocked?:boolean;lawResponse?:{incidentId:string;status:'responding'|'at-scene';targetId:string;returnTarget?:{x:number;y:number}};
  activeHeavenSkill?:string|null; heavenSkillReadyAt?:number; heavenGuardUntil?:number;
  combatHealth?:CombatHealthSave;convalescence?:{phase:'escaping'|'resting';shelter?:MonsterPoint;nextSearchAt?:number};
  knowledge?:import('./LivingKnowledge').LivingKnowledge;
  herbSurvey?:{x:number;y:number;until:number}; herbSaleUntil?:number;
  assignedResourceNodeId?:string;resourceRouteCooldown?:{nodeId:string;until:number};faunaHuntTargetId?:string;faunaHuntLimitDay?:number;faunaHuntsToday?:number;professionTask?:{kind:'repair'|'herb-gather';targetId:string;state:'seeking'|'travelling'|'working'|'blocked';lastReason?:string;inventoryBefore?:number};
}
export type NPCCultivation = Pick<CultivationSave,'realmIndex'|'realmLevel'|'xp'|'spiritualRoot'|'technique'|'techniqueMastery'|'techniqueProgress'>;
export interface WorldClockSave { day:number; minute:number; speed:1|2|4; paused:boolean; }
export interface PossessionSave { npcId:string; remainingMs:number; paidCycles:number; }
export interface HeavenShopEntry { id:string; itemId:string; price?:number; divinePowerPrice?:number; boughtAt:number; owner:string; cargo?:import('./WeaponInstances').WeaponStack[]; instanceId?:string; name?:string; grade?:number; giftedTo?:string; giftedAt?:number; consumedAt?:number; history?:{owner:string;at:number;reason:string}[]; }
export interface HeavenSave { divineLedger?:DivinePowerSave; shopLedger?:HeavenShopEntry[]; level:number; qi:number; qiMax:number; fragments:number; unlocked:string[]; markedNPCs:string[]; followedNPC:string|null; blessingDay:number; blessingCount:number; introSeen:boolean; divinePower:number; divinePowerMax:number; resourceMigrationVersion:number; possession:PossessionSave|null; mode:'heavenly'|'possessing'|'immortal'; playerId:string; originWorldId:string; ascendedCultivators:string[]; activeAscendedId:string|null; giftTransactions?:string[]; lightningReadyAt?:number; }
export type WorldEventStatus='occurred'|'completed'|'rewarded'|'failed';
export interface WorldEvent { id:string; minute:number; day:number; type:string; actorId?:string; targetId?:string; description:string; status?:WorldEventStatus; data?:Record<string,unknown>; }
export interface WorldAccess { playerId:string; role:'owner'|'observer'|'controller'; }
export interface AscendedCultivatorRecord { id:string; npc:SimNPC; originWorldId:string; playerId:string; ascendedAtDay:number; status:'ascended'|'dead'; }
export interface BeastSiegeSave { id:string; day:number; remaining:number; remainingMinutes:number; status:'occurred'|'completed'|'failed'|'rewarded'; }
export type WestFaunaLoot='wood_heart'|'millennial_wood'|'flower_stamen'|'blood_vine'|'centipede_sac'|'python_skin'|'eagle_feather'|'eagle_flame_feather'|'eagle_talon'|'eagle_fire_core'|'stag_antler'|'ancient_wood_marrow'|'beast_core_foundation'|'beast_core_gold'|'beast_core_nascent';
export type TradeItemId='spirit_stone_low'|'spirit_stone_middle'|'spirit_stone_high'|'spirit_stone_supreme'|WestTreasureId|WestFaunaLoot|'ration'|'rice_seed'|'wood'|'iron_ore'|'spirit_herb'|'wolf_pelt'|'wolf_fang'|'demon_core'|'deer_meat'|'scorpion_venom'|'snake_skin'|'boar_tusk'|'crimson_plate'|'toad_sac'|'jade_venom'|'elite_beast_core'|'qi_pill'|'healing_pill'|'iron_sword'|'iron_dao'|'mortal_gift_sword'|'qingfeng_sword';
export type MarketStock = WeaponStack & {itemId:TradeItemId};
export interface ShopSave { business?:import('./ShopCapital').ShopBusiness; id:string; name:string; ownerId:string; areaId:string; openHour:number; closeHour:number; cash:number; stock:MarketStock[]; buyPrices:Partial<Record<TradeItemId,number>>; sellPrices:Partial<Record<TradeItemId,number>>; healingBrewDay?:number; nextQiBrewAt?:number; }
export interface TradeRecord { id:string; day:number; minute:number; buyerId:string; sellerId:string; shopId?:string; itemId:TradeItemId; count:number; unitPrice:number; }
export interface FactionSave { id:string; name:string; type:'city'|'sect'|'village'|'guild'; leaderId:string|null; memberIds:string[]; areaId:string; treasury:MarketStock[]; wealth:number; relations:Record<string,number>; security:number; reputation:number; power:number; territory:string[]; }
export interface SettlementSave { id:string; name:string; populationLimit:number; food:number; materials:MarketStock[]; security:number; guardCaptainId:string|null; lastSiegeDay:number; cityMasterId?:string; }
export type EnvironmentStatus='intact'|'damaged'|'destroyed'|'repairing';
export interface EnvironmentObjectSave {id:string;kind:'house'|'tree';x:number;y:number;maxHp:number;hp:number;defense:number;status:EnvironmentStatus;ownerFactionId?:string;collision:{x:number;y:number;width:number;height:number}|null;restoreCollision?:{x:number;y:number;width:number;height:number};hitbox:{x:number;y:number;width:number;height:number};repairable:boolean;destroyedAtDay?:number;regrowAfterDay?:number;repairProgress:number;repairWorkerId?:string;repairGeneration?:number;mapObjectId?:number;repairSite?:{x:number;y:number};}
export interface GroundDropSave {id:string;itemId:TradeItemId;count:number;x:number;y:number;sourceId:string;createdDay:number;createdMinute:number;status:'ground'|'claimed';claimedBy?:string;claimedEventId?:string;instances?:WeaponInstance[];}
export interface ResourceNodeSave {id:string;kind:'herb';itemId:'spirit_herb';x:number;y:number;amount:number;maxAmount:number;danger:number;reservedBy?:string;depletedAt?:number;harvestCount?:number;nextGrowthAt?:number;}
export type WestFaunaSpecies='wood'|'millennial'|'flower'|'vine'|'centipede'|'eagle'|'stag'|'wood-king';
export type EastFaunaSpecies='bone-skeleton'|'bone-general'|'sand-scorpion'|'sand-worm'|'sand-golem'|'bone-wolf'|'flame-lizard'|'bone-king';
export type FaunaSpecies='wolf'|'boar'|'toad'|WestFaunaSpecies|EastFaunaSpecies;
export type MonsterRank='normal'|'elite';
export type MonsterState='idle'|'patrol'|'detect'|'alert'|'chase'|'attack'|'recover'|'retreat'|'return'|'hit'|'dead'|'sleep'|'awakening';
export type MonsterPoint={x:number;y:number};
export interface MonsterCast {skillId:string;targetId?:string;sequence:number;started:number;origin:MonsterPoint;aim:MonsterPoint;activated:boolean;hitIds:string[];stopped?:boolean;}
export type MonsterEffect='poison'|'root'|'drain'|'lifesteal';
export type MonsterElement='wood'|'poison'|'blood'|'earth'|'wind'|'fire';
export interface MonsterHazard {id:string;sourceId:string;position:MonsterPoint;radius:number;expires:number;nextPulse:number;damage:number;effect?:MonsterEffect;element?:MonsterElement;group?:string;}
export interface MonsterProjectile {id:string;sourceId:string;position:MonsterPoint;direction:MonsterPoint;range:number;damage:number;effect?:MonsterEffect;element?:MonsterElement;}

export interface SpiritTreeSave {age:number;qi:number;species:FaunaSpecies;nextQiAt?:number;phase:'normal'|'spirit'|'dormant'|'waking'|'active';wakeAt?:number;}
export interface FlowerFormSave {phase:'rooted'|'alert'|'waking'|'mobile'|'returning'|'rooting';at:number;}
export interface FaunaRecoverySave {phase:'returning'|'waiting'|'restoring'|'resting';at:number;goal:MonsterPoint;retryAt?:number;}
export interface FaunaSave {qualityTier?:number;altitude?:number;combatHealth?:CombatHealthSave;recovery?:FaunaRecoverySave;targetSeenAt?:number;habitatRevision?:number;patrolRadius?:number;leashRadius?:number;qi?:number;qiAt?:number;flower?:FlowerFormSave;healSpent?:number;injuredUntil?:number;hasteUntil?:number;growth?:SpiritTreeSave;realmIndex?:number;realmLevel?:number;id:string;species:FaunaSpecies;rank:MonsterRank;x:number;y:number;hp:number;maxHp:number;zoneId:string;home:MonsterPoint;alive:boolean;state:MonsterState;targetNpcId?:string;roamTarget?:MonsterPoint;direction?:'south'|'north'|'west'|'east';attackReadyAt:number;nextThinkAt:number;lootCreated:boolean;deathAt?:number;respawnStatus?:'pending'|'fulfilled';hurtUntil?:number;buffUntil?:number;armorUntil?:number;sequence?:number;cooldowns?:Record<string,number>;cast?:MonsterCast;alertUntil?:number;rageUntil?:number;lastSkill?:string;}
export interface FaunaSave {life?:import('./FaunaLife').FaunaLife;}

export interface FaunaRespawnSave {id:string;zoneId:string;sourceDeathId:string;requestedAtMs:number;dueAtMs:number;attempts:number;lastFailure?:string;}
export interface FaunaRespawnZoneStats {totalSpawned:number;failedAttempts:number;lastFailure?:string;lastSpawnAtMs?:number;}
export interface RiverFishSave {id:string;species:'common'|'spirit';x:number;y:number;seed:number;component:number;depthState:'surface-near'|'diving'|'deep-swim'|'rising';phaseMs:number;targetX?:number;targetY?:number;invalidReason?:string;caughtBy?:string;}
export interface WestTreasureSave {id:string;itemId:WestTreasureId;zoneId:string;cycle:number;x:number;y:number;plantedAt:number;harvestedAt?:number;claimedBy?:string;guardSpecies?:FaunaSpecies;guardRank?:MonsterRank;}
export interface EnvironmentSave {westTreasures?:WestTreasureSave[];objects:EnvironmentObjectSave[];drops:GroundDropSave[];processedEventIds:string[];defeatedBeastIds:string[];timberSources?:{id:string;x:number;y:number;renewAt?:number;cuts?:number}[];resourceNodes?:ResourceNodeSave[];fauna?:FaunaSave[];faunaRespawns?:FaunaRespawnSave[];faunaSpawnSerial?:number;faunaClockMs?:number;faunaRespawnStats?:Record<string,FaunaRespawnZoneStats>;fish?:RiverFishSave[];monsterVersion?:number;westernEcologyVersion?:number;faunaTerritoryVersion?:number;eliteReadyAt?:Record<string,number>;monsterHazards?:MonsterHazard[];monsterProjectiles?:MonsterProjectile[];mapId?:string;}
export interface EnvironmentSave {forageStock?:import('./FaunaLife').ForageStock;}
export type CommissionType='repair'|'escort'|'hunt';
export type CommissionStatus='posted'|'accepted'|'in_progress'|'paused'|'completed'|'claimed'|'failed'|'expired'|'cancelled';
export interface CommissionSave {
  commissionId:string;worldId:string;issuerId:string;type:CommissionType;title:string;description:string;targetId:string;target:{x:number;y:number};areaId:string;
  requirements:{profession?:NPCProfession;minRealmIndex?:number};reward:{currency:'spirit_stones';amount:number};rewardSourceId:string;rewardEscrow:number;
  materialsCost:Partial<Record<TradeItemId,number>>;materialsConsumed:boolean;createdDay:number;createdMinute:number;dueAt:number;
  acceptedBy:string|null;progress:number;status:CommissionStatus;sourceEventId:string;rewardTransactionId?:string;materialTransactionId?:string;lastTransitionId?:string;pauseReason?:string;reviewedBy?:string;reviewedAt?:number;
}
export interface CommissionTransaction {id:string;commissionId:string;type:'escrow'|'refund'|'materials'|'reward';day:number;minute:number;fromId:string;toId:string;amount:number;items?:MarketStock[];}
export interface EconomySave { remainderMinutes:number; transactions:TradeRecord[]; businessMetrics?:import('./ShopCapital').BusinessMetrics; silver?:import('./SilverLedger').SilverAudit; }
export type SectRank='tạp_dịch'|'ngoại_môn'|'nội_môn'|'chân_truyền'|'chấp_sự'|'trưởng_lão'|'chưởng_môn';
export interface SectSave { id:string; factionId:string; name:string; leaderId:string; elderIds:string[]; memberLimit:number; rankByNpc:Record<string,SectRank>; mentors:Array<{mentorId:string;discipleId:string;sinceDay:number;trust:number;lessons:number}>; ownedTechniques:TechniqueId[]; reputation:number; power:number; territory:string[]; recruitmentCooldownDay:number; lastStipendDay:number; lastMissionDay:number; developmentGoal:'recruit'|'cultivate'|'gather'|'defend'; }
export interface SectInvitation { id:string; sectId:string; candidateId:string; inviterId:string; createdDay:number; score:number; status:'travelling'|'accepted'|'joined'|'rejected'|'expired'; }
export interface SectMission { id:string; sectId:string; type:'collect-herbs'|'mine-ore'|'hunt-beast'|'cultivate'|'defend-vein'; title:string; resourceId?:TradeItemId; quantity:number; assigneeId:string|null; target:{x:number;y:number}; createdDay:number; dueDay:number; status:'open'|'active'|'completed'|'failed'; rewarded:boolean; }
export interface SpiritVeinSave { id:string; name:string; x:number; y:number; qi:number; maxQi:number; regenerationPerDay:number; ownerFactionId:string|null; control:number; disputed:boolean; discovererIds:string[]; }
export interface FactionConflictSave { id:string; veinId:string; aggressorFactionId:string; defenderFactionId:string|null; startDay:number; resolveDay:number; status:'scouting'|'negotiating'|'disputed'|'controlled'|'withdrawn'|'resolved'; participantIds:string[]; log:string[]; }
export type BoardKind='realm'|'talent'|'treasure'|'achievement'|'prodigy';
export interface TreasureProvenance {id:string;itemId:TradeItemId;sourceEventId:string;ownerId:string;transferEventIds:string[];}
export interface BoardNews {id:string;targetId:string;kind:BoardKind;content:string;itemId?:string;ownerAtPublishId?:string;sourceEventId?:string;provenanceId?:string;day:number;minute:number;createdAt:number;knownBy:string[];reactions:Record<string,string>;expiresDay:number;}
export interface TreasureOffer {id:string;newsId:string;buyerId:string;sellerId:string;itemId:TradeItemId;price:number;status:'pending'|'accepted'|'refused'|'failed';day:number;refusedAt?:number;nextRobberyCheck?:number;transferEventId?:string;provenanceId?:string;}
export interface TreasureDuel {id:string;offerId:string;attackerId:string;defenderId:string;itemId:TradeItemId;status:'approaching'|'fighting'|'won'|'lost'|'retreated'|'cancelled';nextAction:number;round:number;looted:boolean;guardianId?:string;sourceNewsId?:string;sourceEventId?:string;provenanceId?:string;lossEventId?:string;}
export interface DestinyChronicle {sourceId:string;causeSourceId?:string;type:string;day:number;minute:number;description:string;otherId?:string;itemId?:string;}
export interface DestinyRecord {npcId:string;worldId:string;chosenDay:number;chosenMinute:number;initialRealmIndex:number;initialRealmLevel:number;talent:number;root:string;faction:string;initialRelationships:Record<string,number>;investment:number;giftIds:string[];history:DestinyChronicle[];seenIds:string[];}
export interface CultivationMandate {id:string;npcId:string;issuedAt:number;expiresAt:number;readyAt:number;status:'issued'|'accepted'|'active'|'delayed'|'completed'|'failed'|'expired'|'refused'|'cancelled';trainedMinutes:number;kind?:'cultivate'|'travel'|'gather'|'protect'|'avoid';targetId?:string;target?:{x:number;y:number};cost?:number;progress?:number;reason?:string;resourceApplied?:boolean;protectedId?:string;zone?:{name:string;x:number;y:number;width:number;height:number};threatCount?:number;pathFailures?:number;pathRetryAt?:number;guardian?:{duelId:string;enemyId:string;state:'approaching'|'fighting'|'retreated'|'saved'|'failed';nextAttack:number;hitCount:number;};}
export interface NPCPopulationManifest { version:1; target:108; seed:string; initialized:boolean; idsByRole:Partial<Record<PopulationRole,string[]>>; }
export interface AuthorityRealmChange { npcId:string; from:{realmIndex:number;realmLevel:number}; to:{realmIndex:number;realmLevel:number}; reason:string; }
export interface AuthoritySave { version:1; realmBalanceVersion:1; cityMasterId:string; sectLeaderId:string; realmChanges:AuthorityRealmChange[]; }
export interface CityIncidentSave {id:string;combatEventId:string;attackerId:string;victimId:string;suspectId:string;protectedNpcId:string;at:number;severity:number;status:'responding'|'contained'|'cleared';responderIds:string[];cityMasterDispatched:boolean;reason:string;}
export interface DivineWorldSave { combatBalanceVersion?:number; lifespanYear?:number; version:number; worldId:string; access:WorldAccess[]; clock:WorldClockSave; heaven:HeavenSave; npcs:SimNPC[]; events:WorldEvent[]; rewardedEventIds:string[]; sieges:BeastSiegeSave[]; lastSiegeDay:number; ascendedRecords:AscendedCultivatorRecord[]; factions:FactionSave[]; settlement:SettlementSave; shops:ShopSave[]; economy:EconomySave; sects:SectSave[]; invitations:SectInvitation[]; sectMissions:SectMission[]; spiritVeins:SpiritVeinSave[]; factionConflicts:FactionConflictSave[]; boardNews?:BoardNews[]; boardReadyAt?:number; treasureOffers?:TreasureOffer[]; treasureDuels?:TreasureDuel[]; treasureProvenance?:TreasureProvenance[]; destinies?:DestinyRecord[]; cultivationMandates?:CultivationMandate[]; environment?:EnvironmentSave; commissions?:CommissionSave[]; commissionTransactions?:CommissionTransaction[]; commissionBoard?:{x:number;y:number}; commissionClerkId?:string; population?:NPCPopulationManifest; authority?:AuthoritySave; cityLaw?:{version:1;incidents:CityIncidentSave[];handledCombatEventIds:string[];recentAssaults:{attackerId:string;victimId:string;at:number}[]}; }

