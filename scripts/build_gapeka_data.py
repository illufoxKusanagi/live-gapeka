#!/usr/bin/env python3
"""
Build production GAPEKA 2026 + GTFS 2026-2027 JSON datasets in public/data/.

Inputs (data/raw/):
  - all-national-stations.json
  - station_coordinates.csv
  - rekapangapeka2026.html (KP-DJKA No. 116 Tahun 2026)
  - national-gapeka.json (Sumatra Divre I-IV passenger trains)
  - krl-jabodetabek.zip, mrt-jakarta.zip, whoosh.zip,
    lrt-jabodebek.zip, lrt-jakarta.zip, lrt-palembang.zip

Outputs (public/data/ + intermediate data/raw/gtfs-shapes.json):
  - stations.json
  - schedules-intercity.json
  - schedules-local.json
  - schedules-commuter.json
  - schedules-urban.json
  - schedules-freight.json
  - meta.json
  - ../data/raw/gtfs-shapes.json (intermediate for build_rail_spines.mjs)
"""

import csv
import io
import json
import math
import os
import re
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from heapq import heappop, heappush
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_DIR = ROOT / "public" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p = math.pi / 180.0
    a = (
        0.5
        - math.cos((lat2 - lat1) * p) / 2.0
        + math.cos(lat1 * p) * math.cos(lat2 * p) * (1.0 - math.cos((lng2 - lng1) * p)) / 2.0
    )
    return 2.0 * r * math.asin(math.sqrt(max(0.0, min(1.0, a))))


def parse_hhmm(s: str) -> int:
    parts = s.strip().split(":")
    h = int(parts[0])
    m = int(parts[1])
    return h * 60 + m


def fmt_hhmm(minutes: int) -> str:
    m = minutes % 1440
    return f"{m // 60:02d}:{m % 60:02d}"


def title_case_train(name: str) -> str:
    # Preserve abbreviations like YIA, SMO, BST, KA, KRL, MRT, LRT
    keep_upper = {"YIA", "SMO", "BST", "KA", "KRL", "MRT", "LRT", "YK", "BHP", "EJEK", "BBM", "DJKA"}
    words = name.strip().split()
    out = []
    for w in words:
        if w.upper() in keep_upper:
            out.append(w.upper())
        elif w.isupper() or w.islower():
            out.append(w.capitalize())
        else:
            out.append(w)
    return " ".join(out)


# Canonical Master Rail Spines (Java & Sumatra conventional/airport lines)
# Adapted from ref-trackingkrl CONV_LINES + missing 2026 GAPEKA branches (IDO, KLM, SBE, SDT, KRL)
CONV_LINES = [
    # Pantura Barat (Jakarta - Cikampek)
    ["JAKK", "GMR", "PSE", "KMT", "GST", "JNG", "KLD", "BUA", "KLDB", "CUK", "KRI", "BKS", "BKST", "TB", "CIT", "TLM", "CKR", "LMB", "KDH", "KW", "KLI", "KOS", "DWN", "CKP"],
    # Pantura Tengah (Cikampek - Cirebon)
    ["CKP", "TJS", "PAB", "PRI", "CKM", "PGB", "CRA", "HGL", "CLH", "KAB", "TIS", "TLS", "JTB", "KTM", "AWN", "BDW", "CNK", "CN"],
    # Pantura Timur (Cirebon - Semarang - Surabaya)
    ["CN", "CNP", "BBK", "LOS", "TGN", "BB", "TG", "LR", "PML", "PTA", "CO", "SRI", "PK", "BTG", "UJN", "KRP", "PLB", "KNS", "WLR", "KBD", "KLN", "MKG", "JRK", "SMC", "SMT", "ATA", "BBG", "TGW", "GUB", "KGT", "SDI", "NBO", "GBN", "JBN", "PNL", "KNN", "DPL", "RBG", "WDU", "KPA", "CU", "KIT", "BJ", "KPS", "SRJ", "BWO", "BBT", "GEB", "PC", "LMG", "DD", "CME", "BNW", "KDA", "TES", "SBI"],
    # Priangan Barat (Cikampek - Purwakarta - Padalarang - Bandung)
    ["CKP", "CBR", "PWK", "CA", "SUT", "PLD", "CD", "RH", "MSI", "SKT", "CLE", "PDL", "GK", "CMI", "CMD", "CIR", "BD"],
    # Priangan Timur (Bandung - Kroya)
    ["BD", "CTH", "KAC", "GDB", "CMK", "RCK", "HRP", "CCL", "NG", "LBJ", "LL", "CB", "WB", "BMW", "CPD", "CAA", "CAW", "RJP", "IH", "TSM", "AW", "MNJ", "CI", "BJG", "KNP", "BJR", "LN", "MLW", "CPI", "SDR", "GDM", "KWG", "JRL", "LBG", "KH", "MA", "SKP", "KYA"],
    # Garut Branch
    ["CB", "PSJ", "WNR", "GRT"],
    # Bogor - Sukabumi - Cianjur - Padalarang (Pangrango & Siliwangi)
    ["BOO", "BOP", "BTT", "MSG", "CGB", "CCR", "PRK", "CBD", "CSA", "SI", "GDS", "CRG", "LP", "CBB", "CJ", "CRJ", "CPY", "CPT", "PDL"],
    # Tegal - Slawi - Prupuk
    ["TG", "SLW", "PPK"],
    # Cirebon - Purwokerto - Kroya
    ["CN", "CNP", "LWG", "CLD", "KGG", "SGG", "PPK", "LG", "BMA", "KRT", "PAT", "KRR", "KGD", "PWT", "NTG", "KBS", "RDN", "KYA"],
    # Kroya - Solo Balapan
    ["KYA", "KJ", "SPH", "TBK", "IJ", "GB", "KA", "SRW", "KM", "WNS", "KWN", "PRB", "BTH", "KTA", "JN", "WJ", "KDG", "WT", "STL", "RWL", "PTN", "YK", "LPN", "MGW", "BBN", "SWT", "KT", "CE", "DL", "GW", "PWS", "SLO", "SK"],
    # Solo - Madiun - Kertosono - Surabaya
    ["SLO", "SK", "PL", "KMR", "MSR", "SR", "KRO", "KDB", "WK", "NGW", "GG", "MAG", "MN", "BBD", "CRB", "SRD", "BGR", "NJ", "SKM", "BRN", "KTS", "SMB", "JG", "PTR", "SBO", "CRM", "MR", "TRK", "KDN", "KRN", "BH", "SPJ", "WO", "SGU", "SBI"],
    # Solo - Wonogiri (Batara Kresna)
    ["PWS", "STA", "SKH", "PNT", "WNG"],
    # Solo - Gundih - Semarang & Kedungjati branch
    ["SLO", "KADIP", "KO", "SLM", "SUM", "GPK", "KSO", "GD", "SDI", "NBO"],
    ["GD", "TW", "KEJ", "TGG", "BBG", "SMT"],
    # Surabaya Hub (SGU - SB - SBI - KLM - SDT - SBE - IDO)
    ["SGU", "SB"],
    ["SGU", "SDT", "SBE"],
    ["SB", "SDT"],
    ["SBI", "SDT"],
    ["SBI", "KLM", "SBE"],
    ["KDA", "IDO"],
    # Kertosono - Blitar - Malang - Bangil - Surabaya
    ["KTS", "PWA", "PPR", "MGN", "SS", "KD", "NDL", "KRS", "NJG", "TA", "SBL", "NT", "RJ", "BL", "GRM", "TAL", "WG", "KSB", "PGJ", "SBP", "NB", "KPN", "PSI", "MLK", "ML", "BMG", "SGS", "LW", "SKJ", "BG", "PR", "TGA", "SDA", "GDG", "WR", "WO", "SGU"],
    # Tapal Kuda (Bangil - Ketapang)
    ["BG", "PS", "RO", "GI", "BYM", "PB", "LEC", "MLS", "RN", "KK", "RDA", "JTR", "TGL", "BSS", "RBP", "MI", "JR", "AJ", "KTK", "KLT", "LDO", "SPL", "GRN", "MRW", "KBR", "GLM", "SWD", "KSL", "TGR", "SGJ", "RGP", "BWI", "AGO", "KTG"],
    # Cilacap & Karangtalun branch
    ["KYA", "SKP", "MA", "KH", "GM", "CP"],
    ["GM", "KRL"],
    ["CP", "KRL"],
    # Lintas Barat (Jakarta - Rangkasbitung - Merak)
    ["THB", "PLM", "KBY", "PDJ", "JMU", "SDM", "RU", "SRP", "CSK", "CC", "JTK", "PRP", "CJT", "DAR", "TEJ", "TGS", "CKY", "MJ", "CTR", "RK", "JBU", "CT", "CKL", "WLT", "SG", "KRA", "TOJB", "CLG", "KEN", "MER"],
    # Nambo
    ["CTA", "PDRG", "CBN", "NMO"],
    # Bogor line
    ["JAKK", "JAY", "MGB", "SW", "JUA", "GDD", "CKI", "MRI", "TEB", "CW", "DRN", "PSMB", "PSM", "TNT", "LNA", "UP", "UI", "PCN", "DPB", "DP", "CTA", "BJD", "CLT", "BOO"],
    # Loop line Jakarta
    ["MRI", "MTR", "JNG", "POK", "KMT", "GST", "PSE", "KMO", "RJW", "KPB", "AK", "DU", "THB", "SUDB", "SUD", "MRI"],
    ["KPB", "JAKK"],
    # Tangerang line
    ["DU", "GRG", "PSG", "TKO", "BOI", "RW", "KDS", "PI", "BPR", "TTI", "TNG"],
    # Tanjung Priuk line
    ["JAKK", "KPB", "AC", "JIS", "TPK"],
    # Bandara Soetta
    ["MRI", "SUD", "SUDB", "DU", "PSG", "RW", "KDS", "PI", "BPR", "BST"],
    # Bandara YIA
    ["WT", "YIA"],
    # Bandara Adi Soemarmo
    ["SLO", "KADIP", "SMO"],
    # Sumatera Utara (Divre I)
    ["MDN", "BAP", "BTK", "ARB", "LBP", "PBA", "LDT", "TKE", "RPH", "BMB", "TBI", "BDT", "BLI", "PRA", "LMP", "DSU", "SBJ", "KIS", "HL", "TUK", "PUR", "MBM", "PME", "PHA", "MBU", "RAP"],
    ["KIS", "TNB"],
    ["MDN", "BIJ", "KBG", "TJP", "PBN", "BSG"],
    ["ARB", "KNM"],
    ["TBI", "LTD", "TGD", "LAG"],
    ["TBI", "BJL", "DMR", "SIR"],
    # Sumatera Barat (Divre II)
    ["PLA", "PD", "AI", "ATR", "TAB", "LBY", "DUK", "PRU", "LA", "PAK", "KI", "CPH", "PMN", "NRS"],
    ["PD", "BKP", "IMA"],
    ["LA", "SCN", "KTN"],
    ["DUK", "BIM"],
    # Sumatera Selatan & Lampung (Divre III & IV)
    ["KPT", "KAS", "SIG", "PYK", "SDN", "GLB", "KED", "LEB", "PBM"],
    ["PBM", "PNM", "NRU", "BIB", "GNM", "PNG", "UJM", "ME", "MLI", "SCT", "LT", "BGM", "SUA", "SNA", "TI", "MSL", "KOP", "LLG"],
    ["PBM", "TJR", "ASM", "PGG", "MET", "PNW", "BLT", "LBT", "BTA", "KMK", "SPC", "GLS", "MP", "WAY", "GHM", "BBU", "NGN", "TLY", "NRR", "KTP", "CEP", "KB", "CMS", "KAG", "BBA", "SLS", "HJP", "BKI", "RGS", "TGI", "BTI", "RJS", "GDR", "LAR", "TNK"],
]

# Major KAI/KRL/Urban hub codes for commercial stops & isMajor flag
MAJOR_CODES = {
    # Java KAI Major Hubs
    "JAKK", "GMR", "PSE", "MRI", "JNG", "THB", "KPB", "BKS", "CKR", "CKP",
    "BOO", "SI", "RK", "MER", "PWK", "PDL", "CMI", "BD", "KAC", "CB", "GRT",
    "TSM", "BJR", "CN", "CNP", "JTB", "BB", "TG", "PML", "PK", "WLR", "SMC",
    "SMT", "NBO", "GD", "CU", "BJ", "BBT", "LMG", "PPK", "PWT", "KYA", "CP",
    "MA", "GB", "KM", "KTA", "WT", "YK", "LPN", "KT", "PWS", "SLO", "SK", "SR",
    "MN", "NJ", "KTS", "KD", "TA", "BL", "JG", "MR", "SDA", "BG", "ML", "MLK",
    "SGU", "SBI", "SB", "PS", "PB", "KK", "JR", "KLT", "RGP", "BWI", "KTG",
    "BST", "YIA", "SMO", "DU", "SUD", "SUDB", "TNG", "TPK", "DP", "NMO",
    "KLM", "SBE", "SDT", "KRL", "IDO",
    # Sumatra Major Hubs
    "MDN", "BIJ", "PBN", "ARB", "KNM", "TBI", "PMS", "KIS", "TNB", "RAP",
    "PD", "DUK", "BIM", "LA", "PMN", "KTN", "KPT", "PBM", "ME", "LT", "LLG",
    "BTA", "MP", "KTP", "TNK",
    # Urban Transit Major Terminals / Interchanges
    "MRT-LBB", "MRT-BLM", "MRT-DKA", "MRT-BHI",
    "WHOOSH-HLM", "WHOOSH-KRW", "WHOOSH-PDL", "WHOOSH-TGL",
    "LRT-DKH", "LRT-CWG", "LRT-HLM", "LRT-JTM", "LRT-HJM",
    "LRTJKT-PGD", "LRTJKT-VLD", "LRTJKT-MRI",
    "LRTPLM-DJK", "LRTPLM-AMP", "LRTPLM-BDR",
}

# Explicit GTFS Urban Stop ID -> Canonical Code + Clean Name
MRT_STOP_MAP = {
    "MRT1": ("MRT-LBB", "Lebak Bulus"),
    "MRT2": ("MRT-FTM", "Fatmawati"),
    "MRT3": ("MRT-CPR", "Cipete Raya"),
    "MRT4": ("MRT-HJN", "Haji Nawi"),
    "MRT5": ("MRT-BLA", "Blok A"),
    "MRT6": ("MRT-BLM", "Blok M"),
    "MRT7": ("MRT-ASN", "ASEAN"),
    "MRT8": ("MRT-SNY", "Senayan"),
    "MRT9": ("MRT-IST", "Istora Mandiri"),
    "MRT10": ("MRT-BNH", "Bendungan Hilir"),
    "MRT11": ("MRT-STB", "Setiabudi Astra"),
    "MRT12": ("MRT-DKA", "Dukuh Atas"),
    "MRT13": ("MRT-BHI", "Bundaran HI"),
}

WHOOSH_STOP_MAP = {
    "WHOOSH_HALIM": ("WHOOSH-HLM", "Halim (Whoosh)"),
    "WHOOSH_KARAWANG": ("WHOOSH-KRW", "Karawang (Whoosh)"),
    "WHOOSH_PADALARANG": ("WHOOSH-PDL", "Padalarang (Whoosh)"),
    "WHOOSH_TEGALLUAR": ("WHOOSH-TGL", "Tegalluar Summarecon"),
}

LRT_JABODEBEK_STOP_MAP = {
    "ST_DUKUH_ATAS": ("LRT-DKH", "Dukuh Atas LRT"),
    "ST_SETIABUDI": ("LRT-STB", "Setiabudi LRT"),
    "ST_RASUNA_SAID": ("LRT-RSN", "Rasuna Said"),
    "ST_KUNINGAN": ("LRT-KNG", "Kuningan"),
    "ST_PANCORAN": ("LRT-PNC", "Pancoran"),
    "ST_CIKOKO": ("LRT-CKK", "Cikoko"),
    "ST_CILIWUNG": ("LRT-CLW", "Ciliwung"),
    "ST_CAWANG": ("LRT-CWG", "Cawang LRT"),
    "ST_HALIM": ("LRT-HLM", "Halim LRT"),
    "ST_JATIBENING_BARU": ("LRT-JTB", "Jatibening Baru"),
    "ST_CIKUNIR_1": ("LRT-CK1", "Cikunir 1"),
    "ST_CIKUNIR_2": ("LRT-CK2", "Cikunir 2"),
    "ST_BEKASI_BARAT": ("LRT-BKB", "Bekasi Barat"),
    "ST_JATI_MULYA": ("LRT-JTM", "Jatimulya"),
    "ST_TMII": ("LRT-TMI", "TMII"),
    "ST_KAMPUNG_RAMBUTAN": ("LRT-KMR", "Kampung Rambutan"),
    "ST_CIRACAS": ("LRT-CRC", "Ciracas"),
    "ST_HARJAMUKTI": ("LRT-HJM", "Harjamukti"),
}

LRT_JAKARTA_STOP_MAP = {
    "ST_LJ_PEGANGSAAN_DUA": ("LRTJKT-PGD", "Pegangsaan Dua"),
    "ST_LJ_BOULEVARD_UTARA": ("LRTJKT-BVU", "Boulevard Utara"),
    "ST_LJ_BOULEVARD_SELATAN": ("LRTJKT-BVS", "Boulevard Selatan"),
    "ST_LJ_PULOMAS": ("LRTJKT-PLM", "Pulomas"),
    "ST_LJ_EQUESTRIAN": ("LRTJKT-EQS", "Equestrian"),
    "ST_LJ_VELODROME": ("LRTJKT-VLD", "Velodrome"),
    "ST_LJ_RAWAMANGUN": ("LRTJKT-RWM", "Rawamangun"),
    "ST_LJ_PRAMUKA": ("LRTJKT-PRM", "Pramuka"),
    "ST_LJ_MATRAMAN": ("LRTJKT-MTR", "Matraman LRT"),
    "ST_LJ_PROKLAMASI": ("LRTJKT-PRK", "Proklamasi"),
    "ST_LJ_MANGGARAI": ("LRTJKT-MRI", "Manggarai LRT"),
}

LRT_PALEMBANG_STOP_MAP = {
    "LRTS_8072001339": ("LRTPLM-DJK", "DJKA"),
    "LRTS_8072002037": ("LRTPLM-JKB", "Jakabaring"),
    "LRTS_8072001338": ("LRTPLM-PLT", "Polresta"),
    "LRTS_8072002035": ("LRTPLM-AMP", "Ampera"),
    "LRTS_8072001335": ("LRTPLM-CND", "Cinde"),
    "LRTS_8072001226": ("LRTPLM-DSH", "Dishub"),
    "LRTS_8072002034": ("LRTPLM-BMS", "Bumi Sriwijaya"),
    "LRTS_8072002132": ("LRTPLM-DMG", "Demang"),
    "LRTS_8072001918": ("LRTPLM-GRD", "Garuda Dempo"),
    "LRTS_8072001334": ("LRTPLM-RSD", "RSUD"),
    "LRTS_8072001125": ("LRTPLM-PNT", "Punti Kayu"),
    "LRTS_8072002130": ("LRTPLM-ASH", "Asrama Haji"),
    "LRTS_8068427185": ("LRTPLM-BDR", "Bandara SMB II"),
}

# Station code aliases across datasets
CODE_ALIASES = {
    "POC": "PCN",
    "THI": "TTI",
    "DAW": "DWN",
    "MTM": "TLM",
    "BNC": "SUDB",
    "PLG": "BOP",
    "PASIR": "PSJ",
    "DDK": "DD",
    "CGW": "CGB",
    "KLW": "KLN",
    "KND": "KDA",
    "TOJ": "TOJB",
}


def assign_daop(code: str, lat: float, lng: float, island: str, network: str, kci_codes: set) -> str:
    if network == "MRT Jakarta":
        return "MRT Jakarta"
    if network == "LRT Jabodebek":
        return "LRT Jabodebek"
    if network == "LRT Jakarta":
        return "LRT Jakarta"
    if network == "Whoosh":
        return "KCIC Whoosh"
    if network == "LRT Palembang":
        return "LRT Sumsel"

    if island == "Sumatera":
        if lat > 1.0:
            return "DIVRE I Sumut"
        if -1.8 < lat <= 1.0:
            return "DIVRE II Sumbar"
        # Divre III Palembang vs Divre IV Tanjungkarang:
        # Way Tuba (WAY, -4.34) south to TNK is Divre IV; BTA/KTP boundary around lat -4.15..-4.5
        if lat <= -4.15 or code in {"KTP", "BBU", "GHM", "WAY", "NGN", "TLY", "NRR", "CEP", "KB", "CMS", "KAG", "BBA", "SLS", "HJP", "BKI", "RGS", "TGI", "BTI", "RJS", "GDR", "LAR", "TNK"}:
            return "DIVRE IV Tanjungkarang"
        return "DIVRE III Palembang"

    # Java KCI Jabodetabek stations
    if code in kci_codes and code not in {"GMR", "PSE", "JAKK", "MRI", "JNG", "BKS", "CKR", "THB", "KPB", "BOO", "RK", "MER", "SI", "TPK"}:
        return "KCI Jabodetabek"

    # Java DAOP 1-9 geographic + railway boundary classification
    # DAOP 1 Jakarta: Merak -> Cikampek (incl CKP) & Bogor -> Cicurug (CCR)
    if code in {"GMR", "PSE", "JAKK", "MRI", "JNG", "BKS", "CKR", "CKP", "THB", "KPB", "BOO", "BOP", "BTT", "MSG", "CGB", "CCR", "RK", "MER", "TPK", "BST"}:
        return "DAOP 1 Jakarta"
    if lng < 107.47 and lat > -6.82:
        return "DAOP 1 Jakarta"

    # DAOP 2 Bandung: Sukabumi (PRK..SI..PDL) + Purwakarta (CBR..PWK..BD..BJR) + Garut
    if code in {"PRK", "CBD", "CSA", "SI", "GDS", "CRG", "LP", "CBB", "CJ", "CRJ", "CPY", "CPT", "CBR", "PWK", "PDL", "CMI", "BD", "KAC", "CB", "PSJ", "WNR", "GRT", "TSM", "BJR"}:
        return "DAOP 2 Bandung"
    if 106.75 <= lng <= 108.62 and lat < -6.42:
        return "DAOP 2 Bandung"

    # DAOP 3 Cirebon: Tanjungsiang/Pabuaran (TJS..HGL..CN..CNP..LOS) & Songgom/Ciledug
    if code in {"TJS", "PAB", "PRI", "CKM", "PGB", "CRA", "HGL", "CLH", "KAB", "TIS", "TLS", "JTB", "KTM", "AWN", "BDW", "CNK", "CN", "CNP", "BBK", "LOS", "LWG", "CLD", "KGG"}:
        return "DAOP 3 Cirebon"
    if 107.47 <= lng <= 108.82 and lat >= -6.98:
        return "DAOP 3 Cirebon"

    # DAOP 4 Semarang: Tanjung (TGN)..Tegal..Semarang..Gundih(excl/border)..Cepu (CU)
    if code in {"TGN", "BB", "TG", "LR", "PML", "PTA", "CO", "SRI", "PK", "BTG", "UJN", "KNS", "PLB", "KRP", "WLR", "KBD", "KLN", "MKG", "JRK", "SMC", "SMT", "ATA", "BBG", "TGW", "GUB", "KGT", "NBO", "GBN", "JBN", "PNL", "KNN", "DPL", "RBG", "WDU", "KPA", "CU", "TW", "KEJ", "TGG"}:
        return "DAOP 4 Semarang"
    if 108.82 < lng <= 111.65 and lat > -7.28:
        return "DAOP 4 Semarang"

    # DAOP 5 Purwokerto: Slawi/Prupuk..Purwokerto..Kroya..Cilacap..Kutoarjo..Jenar
    if code in {"SLW", "PPK", "LR", "SGG", "LG", "BMA", "KRT", "PAT", "KRR", "KGD", "PWT", "NTG", "KBS", "RDN", "KYA", "KRL", "CP", "GM", "KH", "MA", "SKP", "LN", "MLW", "CPI", "SDR", "GDM", "KWG", "JRL", "LBG", "KJ", "SPH", "TBK", "IJ", "GB", "KA", "SRW", "KM", "WNS", "KWN", "PRB", "BTH", "KTA", "JN"}:
        return "DAOP 5 Purwokerto"
    if 108.62 < lng <= 109.98 and lat <= -6.98:
        return "DAOP 5 Purwokerto"

    # DAOP 6 Yogyakarta: Wojo..Yogyakarta..Solo..Wonogiri..Kedungbanteng(excl)/Gundih
    if code in {"WJ", "KDG", "WT", "YIA", "STL", "RWL", "PTN", "YK", "LPN", "MGW", "BBN", "SWT", "KT", "CE", "DL", "GW", "PWS", "SLO", "SK", "SMO", "KADIP", "PL", "KMR", "SR", "KRO", "MSR", "STA", "SKH", "PNT", "WNG", "SLM", "SUM", "GPK", "KSO", "GD", "SDI", "KO"}:
        return "DAOP 6 Yogyakarta"
    if 109.98 < lng <= 111.12 and lat <= -7.15:
        return "DAOP 6 Yogyakarta"

    # DAOP 7 Madiun: Walikukun..Madiun..Kertosono..Kediri..Blitar(border)
    if code in {"WK", "KDB", "NGW", "GG", "MAG", "MN", "BBD", "CRB", "SRD", "BGR", "NJ", "SKM", "BRN", "KTS", "SMB", "JG", "PTR", "PWA", "PPR", "MGN", "SS", "KD", "NDL", "KRS", "NJG", "TA", "SBL", "NT", "RJ", "BL"}:
        return "DAOP 7 Madiun"
    if 111.12 < lng <= 112.24 and lat <= -7.25:
        return "DAOP 7 Madiun"

    # DAOP 8 Surabaya: Bojonegoro..Surabaya..Mojokerto..Malang..Bangil
    if code in {"KIT", "BJ", "KPS", "SRJ", "BWO", "BBT", "GEB", "PC", "LMG", "DD", "CME", "BNW", "KDA", "IDO", "TES", "SBI", "SGU", "SB", "KLM", "SBE", "SDT", "WO", "WR", "GDG", "SDA", "TGA", "PR", "BG", "SBO", "CRM", "MR", "TRK", "KDN", "KRN", "BH", "SPJ", "GRM", "TAL", "WG", "KSB", "PGJ", "SBP", "NB", "KPN", "PSI", "MLK", "ML", "BMG", "SGS", "LW", "SKJ"}:
        return "DAOP 8 Surabaya"
    if 111.65 < lng <= 112.82:
        return "DAOP 8 Surabaya"

    # DAOP 9 Jember: Pasuruan -> Ketapang
    return "DAOP 9 Jember"


def build_stations():
    with open(RAW_DIR / "all-national-stations.json", encoding="utf-8") as f:
        ans = json.load(f)

    # Load station_coordinates.csv for KCI WGS-84 overrides
    csv_coords = {}
    with open(RAW_DIR / "station_coordinates.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            code = CODE_ALIASES.get(row["sta_id"].strip(), row["sta_id"].strip())
            csv_coords[code] = (float(row["lat"]), float(row["lon"]), row["sta_name"].strip())

    # Collect KRL used stops to tag KCI Jabodetabek stations
    kci_stop_coords = {}
    with zipfile.ZipFile(RAW_DIR / "krl-jabodetabek.zip") as z:
        stops_rows = list(csv.DictReader(io.TextIOWrapper(z.open("stops.txt"), "utf-8-sig")))
        st_rows = list(csv.DictReader(io.TextIOWrapper(z.open("stop_times.txt"), "utf-8-sig")))
        used_ids = {r["stop_id"] for r in st_rows}
        for r in stops_rows:
            if r["stop_id"] in used_ids:
                kci_stop_coords[r["stop_id"]] = (r["stop_name"].strip(), float(r["stop_lat"]), float(r["stop_lon"]))

    stations_by_code = {}

    # 1. Load KAI / LOKAL / Bandara stations from all-national-stations.json
    empty_code_overrides = {
        "KALIM": ("KLM", "Kalimas"),
        "KADIP": ("KADIP", "Kadipiro"),
        "KEMIR": ("KMR", "Kemiri"),
        "MASAR": ("MSR", "Masaran"),
        "BUKIT": ("BKSL", "Bukit Selamat"),
        "HELVE": ("HLV", "Helvetia"),
        "SUNGA": ("SGL", "Sungai Liput"),
        "TANJU": ("TNJR", "Tanjungrajo"),
    }
    skip_ids = {"BATUC", "JATAK", "EKSST", "MADUC", "MADUK", "SIMPA", "TERMI"}

    for s in ans:
        stype = s.get("type", "KAI")
        if stype in ("MRT", "LRT", "Whoosh"):
            continue  # Added cleanly from GTFS below with canonical codes
        sid = s.get("id", "")
        if sid in skip_ids:
            continue
        raw_code = (s.get("code") or "").strip()
        name = s.get("name", "").strip()
        if not raw_code:
            if sid in empty_code_overrides:
                raw_code, name = empty_code_overrides[sid]
            else:
                continue
        code = CODE_ALIASES.get(raw_code, raw_code).upper()
        if code in stations_by_code and raw_code != code:
            continue
        lat, lng = float(s["coords"][0]), float(s["coords"][1])
        if code in csv_coords:
            lat, lng, _ = csv_coords[code]
        network = s.get("network") or "KAI"
        if network in ("PT. Kereta Api Indonesia (Persero)", "PT Kereta Api Indonesia (Persero)", "PT Kereta Api Indonesia", "", "KAI WIsata", "KAI Wisata"):
            network = "KAI"
        stations_by_code[code] = {
            "code": code,
            "name": name,
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "island": "Sumatera" if s.get("island") == "Sumatera" else "Jawa",
            "network": network,
        }

    # Ensure JTK uses exact GTFS/CSV coords
    if "JTK" in csv_coords:
        lat, lng, _ = csv_coords["JTK"]
        stations_by_code["JTK"] = {
            "code": "JTK",
            "name": "Jatake",
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "island": "Jawa",
            "network": "KAI Commuter",
        }

    # Map every KRL GTFS stop_id -> canonical station code
    kai_list = list(stations_by_code.values())
    krl_gtfs_to_code = {}
    kci_codes = set()
    for stop_id, (sname, slat, slng) in kci_stop_coords.items():
        # Prefer exact name match or closest within 0.5km
        norm = sname.lower().replace("stasiun ", "").replace(" ", "")
        matched = None
        for st in kai_list:
            if st["island"] == "Jawa" and st["name"].lower().replace(" ", "") == norm:
                matched = st
                break
        if matched is None:
            # Known spelling variations
            alt = {
                "tanjungpriok": "TPK",
                "metlandtelagamurni": "TLM",
                "bojonggede": "BJD",
                "parungpanjang": "PRP",
                "batuceper": "BPR",
                "jatake": "JTK",
                "pondokcina": "PCN",
                "tanahtinggi": "TTI",
                "bnicity": "SUDB",
            }.get(norm)
            if alt and alt in stations_by_code:
                matched = stations_by_code[alt]
        if matched is None:
            matched = min(
                (st for st in kai_list if st["island"] == "Jawa"),
                key=lambda st: haversine_km(slat, slng, st["lat"], st["lng"]),
            )
        krl_gtfs_to_code[stop_id] = matched["code"]
        kci_codes.add(matched["code"])

    # 2. Add Urban Transit stations from GTFS ZIPs with exact WGS-84 coords
    gtfs_urban_specs = [
        ("mrt-jakarta.zip", MRT_STOP_MAP, "Jawa", "MRT Jakarta"),
        ("whoosh.zip", WHOOSH_STOP_MAP, "Jawa", "Whoosh"),
        ("lrt-jabodebek.zip", LRT_JABODEBEK_STOP_MAP, "Jawa", "LRT Jabodebek"),
        ("lrt-jakarta.zip", LRT_JAKARTA_STOP_MAP, "Jawa", "LRT Jakarta"),
        ("lrt-palembang.zip", LRT_PALEMBANG_STOP_MAP, "Sumatera", "LRT Palembang"),
    ]
    urban_gtfs_to_code = {}
    for zname, smap, island, network in gtfs_urban_specs:
        with zipfile.ZipFile(RAW_DIR / zname) as z:
            rows = {r["stop_id"]: r for r in csv.DictReader(io.TextIOWrapper(z.open("stops.txt"), "utf-8-sig"))}
            for stop_id, (canon_code, clean_name) in smap.items():
                r = rows[stop_id]
                stations_by_code[canon_code] = {
                    "code": canon_code,
                    "name": clean_name,
                    "lat": round(float(r["stop_lat"]), 6),
                    "lng": round(float(r["stop_lon"]), 6),
                    "island": island,
                    "network": network,
                }
                urban_gtfs_to_code[(zname, stop_id)] = canon_code

    # Finalize daop and isMajor
    stations_out = []
    for code in sorted(stations_by_code.keys()):
        st = stations_by_code[code]
        daop = assign_daop(code, st["lat"], st["lng"], st["island"], st["network"], kci_codes)
        stations_out.append({
            "code": code,
            "name": st["name"],
            "lat": st["lat"],
            "lng": st["lng"],
            "island": st["island"],
            "daop": daop,
            "network": st["network"],
            "isMajor": code in MAJOR_CODES,
        })

    return stations_out, {s["code"]: s for s in stations_out}, krl_gtfs_to_code, urban_gtfs_to_code


def build_rail_graph(stations_map: dict):
    """Build undirected haversine-weighted graph from CONV_LINES, contracting any node missing from stations_map."""
    adj = defaultdict(dict)

    def add_edge(u, v):
        if u == v or u not in stations_map or v not in stations_map:
            return
        d = haversine_km(stations_map[u]["lat"], stations_map[u]["lng"], stations_map[v]["lat"], stations_map[v]["lng"])
        d = max(d, 0.2)
        if v not in adj[u] or d < adj[u][v]:
            adj[u][v] = d
            adj[v][u] = d

    for line in CONV_LINES:
        resolved = []
        for tok in line:
            c = CODE_ALIASES.get(tok, tok)
            if c in stations_map:
                if not resolved or resolved[-1] != c:
                    resolved.append(c)
        for i in range(len(resolved) - 1):
            add_edge(resolved[i], resolved[i + 1])

    return adj


def dijkstra(adj: dict, start: str, goal: str, blocked_nodes=None, blocked_edges=None):
    if start == goal:
        return [start]
    if start not in adj or goal not in adj:
        return None
    blocked_nodes = blocked_nodes or set()
    blocked_edges = blocked_edges or set()
    pq = [(0.0, start)]
    dist = {start: 0.0}
    prev = {}
    while pq:
        d, u = heappop(pq)
        if u == goal:
            path = []
            cur = goal
            while cur is not None:
                path.append(cur)
                cur = prev.get(cur)
            return list(reversed(path))
        if d > dist.get(u, float("inf")):
            continue
        for v, w in adj[u].items():
            if v in blocked_nodes and v != goal:
                continue
            if (u, v) in blocked_edges or (v, u) in blocked_edges:
                continue
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                prev[v] = u
                heappush(pq, (nd, v))
    return None


def route_waypoints(adj: dict, waypoints: list, blocked_nodes=None):
    if len(waypoints) < 2:
        return waypoints
    full = []
    for i in range(len(waypoints) - 1):
        seg = dijkstra(adj, waypoints[i], waypoints[i + 1], blocked_nodes=blocked_nodes)
        if not seg:
            # Fallback without blocked_nodes if constrained path fails
            seg = dijkstra(adj, waypoints[i], waypoints[i + 1])
        if not seg:
            seg = [waypoints[i], waypoints[i + 1]]
        if full:
            full.extend(seg[1:])
        else:
            full.extend(seg)
    return full


# Pantura vs Selatan corridor disambiguation for Java trains
PANTURA_TRAINS = {
    "ANGGREK", "ARGO ANJASMORO", "SEMBRANI", "AIRLANGGA", "DHARMAWANGSA",
    "GUMARANG", "KERTAJAYA", "PANDALUNGAN", "BLAMBANGAN", "JAYABAYA",
    "BRAWIJAYA", "MAJAPAHIT", "MATARMAJA", "BRANTAS",
    "PARCEL UTARA 1", "PARCEL UTARA 2",
}
SELATAN_TRAINS = {
    "GAJAYANA", "GAJAYANA FAKULTATIF", "SINGASARI",
    "ARGO SEMERU", "BIMA", "GAYABARU SELATAN", "JAYAKARTA",
    "ARGO DWIPANGGA", "ARGO LAWU", "BATAVIA", "MANAHAN",
    "FAJAR UTAMA SOLO", "SENJA UTAMA SOLO", "MATARAM", "JAKA TINGKIR",
    "BOGOWONTO", "GAJAHWONG", "PROGO", "TAKSAKA",
    "FAJAR UTAMA YK", "SENJA UTAMA YK", "BOROBUDUR", "MADIUN JAYA",
    "PARCEL TENGAH 1", "PARCEL TENGAH 2",
    "PARCEL SELATAN 1", "PARCEL SELATAN 2",
}


def resolve_java_waypoints(name: str, rel: str, sec: str) -> tuple[list[str], set[str] | None]:
    tokens = [CODE_ALIASES.get(t.strip(), t.strip()) for t in rel.split("-")]
    uname = name.strip().upper()
    blocked = None

    # Special Central Java loop: Joglosemarkerto
    if rel == "SLO-TG-SLO":
        return ["SLO", "YK", "PWT", "TG", "SMT", "GD", "SLO"], None
    if rel == "SLO-TG-SLO-SMT":
        return ["SLO", "YK", "PWT", "TG", "SMT", "GD", "SLO", "GD", "SMT"], None
    if uname == "JOGLOSEMARKERTO" and rel == "PWT-TG-SLO":
        return ["PWT", "TG", "SMT", "GD", "SLO"], None

    # Special East Java loop: Dhoho (counter-clockwise) vs Penataran (clockwise)
    if "DHOHO" in uname:
        if rel == "SB-KTS-SB":
            return ["SB", "SGU", "MR", "KTS", "BL", "ML", "BG", "SDA", "SGU", "SB"], None
        if rel == "SB-KTS-ML":
            return ["SB", "SGU", "MR", "KTS", "BL", "ML"], None
        if rel == "SB-KTS-BL":
            return ["SB", "SGU", "MR", "KTS", "BL"], None
    if "PENATARAN" in uname:
        if rel == "SB-KTS-SB":
            return ["SB", "SGU", "SDA", "BG", "ML", "BL", "KTS", "MR", "SGU", "SB"], None
        if rel == "BL-KTS-SB":
            return ["BL", "KTS", "MR", "SGU", "SB"], None
        if rel == "ML-KTS-SB":
            return ["ML", "BL", "KTS", "MR", "SGU", "SB"], None

    # Jenggala (via Sidoarjo)
    if "JENGGALA" in uname and len(tokens) == 3 and tokens[1] == "SBI":
        if tokens[0] == "MR":
            return ["MR", "SDA", "SGU", "SBI", tokens[2]], None
        if tokens[2] == "MR":
            return [tokens[0], "SBI", "SGU", "SDA", "MR"], None

    # Pantura vs Selatan disambiguation for 2-token cross-Java trains
    if len(tokens) == 2:
        o, d = tokens[0], tokens[1]
        if uname in PANTURA_TRAINS:
            if d in ("BL", "ML") and o in ("GMR", "PSE", "KPB"):
                return [o, "CN", "SMT", "GD", "SLO", "MN", "KTS", "BL", d] if d == "ML" else [o, "CN", "SMT", "GD", "SLO", "MN", "KTS", "BL"], None
            if o in ("BL", "ML") and d in ("GMR", "PSE", "KPB"):
                return ([o, "BL", "KTS", "MN", "SLO", "GD", "SMT", "CN", d] if o == "ML" else [o, "KTS", "MN", "SLO", "GD", "SMT", "CN", d]), None
            blocked = {"PWT", "KYA", "YK"}
        elif uname in SELATAN_TRAINS:
            if o in ("GMR", "PSE", "KPB") and d == "ML":
                return [o, "CN", "PWT", "KYA", "YK", "SLO", "MN", "KTS", "BL", "ML"], None
            if o == "ML" and d in ("GMR", "PSE", "KPB"):
                return ["ML", "BL", "KTS", "MN", "SLO", "YK", "KYA", "PWT", "CN", d], None
            if o in ("GMR", "PSE", "KPB") and d == "BL":
                return [o, "CN", "PWT", "KYA", "YK", "SLO", "MN", "KTS", "BL"], None
            if o == "BL" and d in ("GMR", "PSE", "KPB"):
                return ["BL", "KTS", "MN", "SLO", "YK", "KYA", "PWT", "CN", d], None
            if o in ("BD", "KAC") and d in ("SGU", "SB"):
                return [o, "KYA", "YK", "SLO", "MN", "KTS", d], None
            if d in ("BD", "KAC") and o in ("SGU", "SB"):
                return [o, "KTS", "MN", "SLO", "YK", "KYA", d], None
            blocked = {"TG", "PK", "SMT", "SMC", "SBI", "CU", "BJ", "NBO"}
        # Any other BD/KAC <-> East Java (Pasundan, Kahuripan, Malabar)
        if o in ("BD", "KAC") and d in ("SGU", "SB", "ML", "BL", "SLO", "KTA"):
            blocked = {"CKP", "PWK", "CN", "SMT", "SBI", "CU", "BJ", "NBO"}
        if d in ("BD", "KAC") and o in ("SGU", "SB", "ML", "BL", "SLO", "KTA"):
            blocked = {"CKP", "PWK", "CN", "SMT", "SBI", "CU", "BJ", "NBO"}

    # Kamandaka / Kaligung / Tegal-Semarang via Pantura
    if "KAMANDAKA" in uname and "SMT" in tokens and "PWT" in tokens:
        if tokens[0] == "PWT":
            return ["PWT", "TG", "SMT"], None
        if tokens[-1] == "PWT":
            return ["SMT", "TG", "PWT"], None

    return tokens, blocked


def interpolate_stops(path: list[str], stations_map: dict, dep_min: int, arr_min: int, mode: str, commercial_codes=None):
    """Assign realistic arr/dep/pass/dwell integer minutes along a station path."""
    if len(path) < 2:
        return [{"code": c, "arr": dep_min, "dep": dep_min, "pass": False, "dwell": 0} for c in path]

    n = len(path)
    cum_dist = [0.0]
    for i in range(n - 1):
        u, v = path[i], path[i + 1]
        d = haversine_km(stations_map[u]["lat"], stations_map[u]["lng"], stations_map[v]["lat"], stations_map[v]["lng"])
        cum_dist.append(cum_dist[-1] + max(d, 0.3))
    total_dist = cum_dist[-1] or 1.0

    # Determine which intermediate stations are commercial stops vs pass-through (Ls)
    is_stop = [False] * n
    is_stop[0] = True
    is_stop[-1] = True
    dwells = [0] * n

    if mode in ("local", "airport", "commuter"):
        for i in range(1, n - 1):
            is_stop[i] = True
            dwells[i] = 1
    elif mode == "freight":
        for i in range(1, n - 1):
            if stations_map[path[i]]["isMajor"] or (commercial_codes and path[i] in commercial_codes):
                is_stop[i] = True
                dwells[i] = 5 if (arr_min - dep_min) > 480 else 3
    else:  # intercity
        for i in range(1, n - 1):
            c = path[i]
            if (commercial_codes and c in commercial_codes) or stations_map[c]["isMajor"]:
                is_stop[i] = True
                dwells[i] = 3 if c in {"CN", "SMT", "PWT", "KYA", "YK", "SLO", "MN", "KTS", "BD", "CKP", "PWK", "SGU", "SBI"} else 2

    total_dwell = sum(dwells[1:-1])
    total_dur = max(1, arr_min - dep_min)
    # Scale down dwells if trip is short
    if total_dwell > total_dur * 0.35:
        scale = (total_dur * 0.25) / max(1, total_dwell)
        for i in range(1, n - 1):
            if is_stop[i]:
                dwells[i] = max(1, int(round(dwells[i] * scale))) if total_dur > n else 0
        total_dwell = sum(dwells[1:-1])

    run_time = max(1, total_dur - total_dwell)

    stops = []
    cum_dwell = 0
    prev_dep = dep_min
    for i, c in enumerate(path):
        if i == 0:
            stops.append({"code": c, "arr": dep_min, "dep": dep_min, "pass": False, "dwell": 0})
            prev_dep = dep_min
        elif i == n - 1:
            final_arr = max(prev_dep, arr_min)
            stops.append({"code": c, "arr": final_arr, "dep": final_arr, "pass": False, "dwell": 0})
        else:
            frac = cum_dist[i] / total_dist
            a = dep_min + int(round(frac * run_time)) + cum_dwell
            a = max(prev_dep, min(a, arr_min))
            dw = dwells[i] if is_stop[i] else 0
            if a + dw > arr_min:
                dw = max(0, arr_min - a)
            d_time = a + dw
            cum_dwell += dw
            prev_dep = d_time
            stops.append({
                "code": c,
                "arr": a,
                "dep": d_time,
                "pass": not is_stop[i],
                "dwell": dw,
            })
    return stops


def infer_corridor(category: str, path: list[str], daop_map: dict, origin: str, dest: str) -> str:
    if category == "mrt":
        return "MRT Jakarta"
    if category == "whoosh":
        return "KCIC Whoosh"
    if category == "lrt":
        if origin.startswith("LRTPLM"):
            return "LRT Sumsel"
        if origin.startswith("LRTJKT"):
            return "LRT Jakarta"
        return "LRT Jabodebek"
    path_set = set(path)
    if daop_map[origin].startswith("DIVRE"):
        d = daop_map[origin]
        if "I " in d:
            return "Sumatra Divre I"
        if "II " in d:
            return "Sumatra Divre II"
        return "Sumatra Divre III/IV"
    if category == "commuter":
        if "YK" in path_set or "SLO" in path_set or "PL" in path_set:
            return "Yogyakarta-Solo"
        return "Jabodetabek"
    if category == "airport":
        if "BST" in path_set:
            return "Bandara Soetta"
        if "YIA" in path_set:
            return "Bandara YIA"
        if "SMO" in path_set:
            return "Bandara Adi Soemarmo"
        return "Bandara"
    if any(c in path_set for c in ("PK", "TG", "WLR", "CU", "BJ")) and any(c in path_set for c in ("YK", "PWT", "KYA", "MN")):
        return "Lintas Jawa"
    if any(c in path_set for c in ("PK", "TG", "WLR", "SMT", "CU", "BJ", "LMG")):
        return "Pantura"
    if any(c in path_set for c in ("PWT", "KYA", "YK", "SLO", "MN", "KTS")):
        return "Selatan"
    if any(c in path_set for c in ("BD", "KAC", "PDL", "TSM", "BJR", "SI", "GRT")):
        return "Priangan"
    if any(c in path_set for c in ("ML", "BL", "JR", "KTG", "PB", "BG", "SGU", "SBI")):
        return "Jawa Timur"
    return "Jabodetabek-Banten"


def get_line_color(category: str, service_class: str, route_id: str = "", origin: str = "") -> str:
    if category == "intercity":
        sc = service_class.lower()
        if "argo" in sc or "eksekutif" == sc:
            return "#f97316"
        return "#fb923c"
    if category == "local":
        return "#22c55e"
    if category == "airport":
        return "#0ea5e9"
    if category == "freight":
        return "#a1a1aa"
    if category == "mrt":
        return "#06b6d4"
    if category == "whoosh":
        return "#dc2626"
    if category == "lrt":
        if origin.startswith("LRTPLM"):
            return "#eab308"
        if origin.startswith("LRTJKT"):
            return "#f43f5e"
        return "#14b8a6"
    if category == "commuter":
        if route_id in ("R_BOGOR", "R_NAMBO"):
            return "#ef4444"
        if route_id == "R_CIKARANG":
            return "#3b82f6"
        if route_id == "R_RANGKAS":
            return "#84cc16"
        if route_id == "R_TANGERANG":
            return "#a855f7"
        if route_id == "R_PRIOK":
            return "#ec4899"
        return "#e11d48"  # KRL Jogja-Solo
    return "#f97316"


def get_max_speed(category: str, service_class: str) -> int:
    if category == "whoosh":
        return 350
    if category == "intercity":
        sc = service_class.lower()
        if "argo" in sc or "eksekutif" == sc:
            return 120
        return 105
    if category == "airport":
        return 100
    if category == "commuter":
        return 90
    if category == "mrt":
        return 80
    if category == "lrt":
        return 80
    if category == "local":
        return 80
    if category == "freight":
        return 70
    return 90


def process_java_gapeka(stations_map: dict, adj: dict):
    with open(RAW_DIR / "rekapangapeka2026.html", encoding="utf-8") as f:
        html = f.read()
    m = re.search(r"var\s+T\s*=\s*(\{.*?\});", html, re.S)
    if not m:
        raise RuntimeError("Could not locate var T in rekapangapeka2026.html")
    T = json.loads(m.group(1))

    daop_map = {c: s["daop"] for c, s in stations_map.items()}
    intercity, local, commuter, freight = [], [], [], []
    unresolved = []

    sections = [("jj", T["jj"]), ("lk", T["lk"]), ("cm", T["cm"]), ("br", T["br"])]
    for sec, rows in sections:
        for idx, row in enumerate(rows):
            ka_no, sclass, raw_name, rel, dep_str, arr_str, flag = row
            # Skip Jabodetabek KRL rows in T.cm (covered by richer krl-jabodetabek.zip GTFS)
            if sec == "cm" and "Bandara" not in sclass:
                continue

            if sec == "jj":
                category = "intercity"
                bucket = intercity
            elif sec == "br":
                category = "freight"
                bucket = freight
            elif sec == "cm":
                category = "airport"
                bucket = local
            else:  # sec == "lk"
                if "Commuter Line Yogyakarta" in sclass:
                    category = "commuter"
                    bucket = commuter
                elif "Bandara" in sclass:
                    category = "airport"
                    bucket = local
                else:
                    category = "local"
                    bucket = local

            name = title_case_train(raw_name)
            waypoints, blocked = resolve_java_waypoints(raw_name, rel, sec)
            if any(w not in stations_map for w in waypoints):
                unresolved.append((sec, ka_no, rel))
                continue

            path = route_waypoints(adj, waypoints, blocked_nodes=blocked)
            if len(path) < 2:
                unresolved.append((sec, ka_no, rel))
                continue

            dep_min = parse_hhmm(dep_str)
            arr_min = parse_hhmm(arr_str)
            if arr_min <= dep_min:
                arr_min += 1440

            # Multi-day freight check (>24h cross-Java trips)
            o_st, d_st = stations_map[path[0]], stations_map[path[-1]]
            straight_km = haversine_km(o_st["lat"], o_st["lng"], d_st["lat"], d_st["lng"])
            if straight_km > 150 and (arr_min - dep_min) > 0:
                implied_kmh = straight_km / ((arr_min - dep_min) / 60.0)
                if implied_kmh > 130:
                    arr_min += 1440

            commercial_codes = set(waypoints)
            stops = interpolate_stops(path, stations_map, dep_min, arr_min, category, commercial_codes)
            origin = path[0]
            dest = path[-1]
            corridor = infer_corridor(category, path, daop_map, origin, dest)

            bucket.append({
                "id": f"KAI-{sec.upper()}-{ka_no}",
                "kaNumber": str(ka_no),
                "name": name,
                "category": category,
                "serviceClass": sclass,
                "relation": rel,
                "origin": origin,
                "destination": dest,
                "originName": stations_map[origin]["name"],
                "destinationName": stations_map[dest]["name"],
                "depTime": fmt_hhmm(dep_min),
                "arrTime": fmt_hhmm(arr_min),
                "facultative": bool(flag == 1 or "F" in str(ka_no)),
                "days": "daily",
                "maxSpeedKmh": get_max_speed(category, sclass),
                "lineColor": get_line_color(category, sclass, origin=origin),
                "corridor": corridor,
                "stops": stops,
            })

    return intercity, local, commuter, freight, unresolved


def process_sumatra_gapeka(stations_map: dict, adj: dict):
    with open(RAW_DIR / "national-gapeka.json", encoding="utf-8") as f:
        ng = json.load(f)

    sum_codes = {c for c, s in stations_map.items() if s["island"] == "Sumatera" and s["network"] not in ("LRT Palembang",)}
    daop_map = {c: s["daop"] for c, s in stations_map.items()}
    sum_intercity, sum_local = [], []

    for idx, t in enumerate(ng):
        sched = t.get("schedule", {})
        raw_codes = [CODE_ALIASES.get(c, c) for c in sched.keys()]
        if not any(c in sum_codes for c in raw_codes):
            continue
        valid_pairs = [(CODE_ALIASES.get(c, c), tm) for c, tm in sched.items() if CODE_ALIASES.get(c, c) in stations_map]
        if len(valid_pairs) < 2:
            continue

        # Parse chronological commercial stop times
        comm_stops = []
        prev_t = -1
        for c, tm in valid_pairs:
            m = parse_hhmm(tm)
            if prev_t >= 0 and m < prev_t:
                m += 1440
            comm_stops.append((c, m))
            prev_t = m

        # Build full physical spine path with intermediate pass-throughs between consecutive commercial stops
        stops = []
        for i in range(len(comm_stops)):
            c, t_cur = comm_stops[i]
            if i == 0:
                stops.append({"code": c, "arr": t_cur, "dep": t_cur, "pass": False, "dwell": 0})
                continue
            c_prev, t_prev = comm_stops[i - 1]
            seg = dijkstra(adj, c_prev, c)
            if seg and len(seg) > 2:
                seg_dists = [0.0]
                for j in range(len(seg) - 1):
                    d = haversine_km(stations_map[seg[j]]["lat"], stations_map[seg[j]]["lng"], stations_map[seg[j + 1]]["lat"], stations_map[seg[j + 1]]["lng"])
                    seg_dists.append(seg_dists[-1] + max(d, 0.3))
                tot_d = seg_dists[-1] or 1.0
                dt = max(1, t_cur - stops[-1]["dep"])
                for j in range(1, len(seg) - 1):
                    frac = seg_dists[j] / tot_d
                    tm_mid = stops[-1]["dep"] + int(round(frac * dt))
                    tm_mid = max(stops[-1]["dep"], min(tm_mid, t_cur))
                    stops.append({"code": seg[j], "arr": tm_mid, "dep": tm_mid, "pass": True, "dwell": 0})

            dwell = 0 if i == len(comm_stops) - 1 else 1
            if i < len(comm_stops) - 1 and t_cur + dwell > comm_stops[i + 1][1]:
                dwell = 0
            stops.append({"code": c, "arr": t_cur, "dep": t_cur + dwell, "pass": False, "dwell": dwell})

        line_type = t.get("line", "LOKAL")
        if line_type == "ANTARKOTA":
            category = "intercity"
            sclass = "Antarkota Sumatra"
            bucket = sum_intercity
        elif line_type == "BANDARA":
            category = "airport"
            sclass = "Bandara Sumatra"
            bucket = sum_local
        else:
            category = "local"
            sclass = "Ekonomi Lokal Sumatra"
            bucket = sum_local

        origin = stops[0]["code"]
        dest = stops[-1]["code"]
        ka_no = str(t.get("id", f"SUM{idx}")).replace("KA ", "").strip()
        path_codes = [s["code"] for s in stops]
        corridor = infer_corridor(category, path_codes, daop_map, origin, dest)

        bucket.append({
            "id": f"SUM-{ka_no.replace(' ', '-')}",
            "kaNumber": ka_no,
            "name": title_case_train(t.get("name", ka_no)),
            "category": category,
            "serviceClass": sclass,
            "relation": f"{origin}-{dest}",
            "origin": origin,
            "destination": dest,
            "originName": stations_map[origin]["name"],
            "destinationName": stations_map[dest]["name"],
            "depTime": fmt_hhmm(stops[0]["dep"]),
            "arrTime": fmt_hhmm(stops[-1]["arr"]),
            "facultative": "F" in ka_no.upper(),
            "days": "daily",
            "maxSpeedKmh": get_max_speed(category, sclass),
            "lineColor": get_line_color(category, sclass, origin=origin),
            "corridor": corridor,
            "stops": stops,
        })

    return sum_intercity, sum_local


def parse_gtfs_time_min(s: str) -> int:
    parts = s.strip().split(":")
    h, m = int(parts[0]), int(parts[1])
    sec = int(parts[2]) if len(parts) > 2 else 0
    return h * 60 + m + (1 if sec >= 30 else 0)


def process_gtfs_feed(
    zname: str,
    prefix: str,
    category: str,
    stop_map: dict,
    stations_map: dict,
    shapes_out: dict,
    pair_shapes: dict,
    mode_tag: str,
):
    with zipfile.ZipFile(RAW_DIR / zname) as z:
        routes = {r["route_id"]: r for r in csv.DictReader(io.TextIOWrapper(z.open("routes.txt"), "utf-8-sig"))}
        trips = list(csv.DictReader(io.TextIOWrapper(z.open("trips.txt"), "utf-8-sig")))
        calendar = {r["service_id"]: r for r in csv.DictReader(io.TextIOWrapper(z.open("calendar.txt"), "utf-8-sig"))}

        stop_times_by_trip = defaultdict(list)
        for r in csv.DictReader(io.TextIOWrapper(z.open("stop_times.txt"), "utf-8-sig")):
            stop_times_by_trip[r["trip_id"]].append(r)

        if "shapes.txt" in z.namelist():
            raw_shapes = defaultdict(list)
            for r in csv.DictReader(io.TextIOWrapper(z.open("shapes.txt"), "utf-8-sig")):
                seq = int(r["shape_pt_sequence"])
                raw_shapes[r["shape_id"]].append((seq, round(float(r["shape_pt_lon"]), 5), round(float(r["shape_pt_lat"]), 5)))
            for sid, pts in raw_shapes.items():
                pts.sort(key=lambda x: x[0])
                shapes_out[f"{prefix}:{sid}"] = [[lon, lat] for _, lon, lat in pts]

    daop_map = {c: s["daop"] for c, s in stations_map.items()}
    dedup = {}

    for t in trips:
        tid = t["trip_id"]
        st_rows = stop_times_by_trip.get(tid)
        if not st_rows or len(st_rows) < 2:
            continue
        st_rows.sort(key=lambda x: int(x["stop_sequence"]))

        stops = []
        for idx, r in enumerate(st_rows):
            code = stop_map.get(r["stop_id"])
            if not code or code not in stations_map:
                continue
            arr = parse_gtfs_time_min(r["arrival_time"])
            dep = parse_gtfs_time_min(r["departure_time"])
            if dep < arr:
                dep = arr
            # Ensure monotonic across consecutive stops
            if stops and arr < stops[-1]["dep"]:
                arr = stops[-1]["dep"]
                dep = max(arr, dep)
            dwell = 0 if (idx == 0 or idx == len(st_rows) - 1) else (dep - arr)
            stops.append({"code": code, "arr": arr, "dep": dep if idx < len(st_rows) - 1 else arr, "pass": False, "dwell": dwell})

        if len(stops) < 2:
            continue

        # Service days classification
        cal = calendar.get(t["service_id"], {})
        wk = all(cal.get(d) == "1" for d in ("monday", "tuesday", "wednesday", "thursday", "friday"))
        we = cal.get("saturday") == "1" or cal.get("sunday") == "1"
        if wk and we:
            days = "daily"
        elif wk:
            days = "weekday"
        elif we:
            days = "weekend"
        else:
            days = "daily"

        route = routes.get(t["route_id"], {})
        route_long = route.get("route_long_name") or route.get("route_short_name") or prefix
        ka_no = (t.get("trip_short_name") or tid).strip()
        origin = stops[0]["code"]
        dest = stops[-1]["code"]
        dep_time = fmt_hhmm(stops[0]["dep"])
        arr_time = fmt_hhmm(stops[-1]["arr"])

        # Deduplicate identical trips across WEEKDAY/WEEKEND service_ids -> merge to "daily"
        sig = (t["route_id"], origin, dest, dep_time, arr_time, len(stops))
        if sig in dedup:
            existing = dedup[sig]
            if existing["days"] != days:
                existing["days"] = "daily"
            continue

        shape_id = t.get("shape_id")
        if shape_id and f"{prefix}:{shape_id}" in shapes_out:
            skey = f"{prefix}:{shape_id}"
            for i in range(len(stops) - 1):
                pk = f"{mode_tag}:{stops[i]['code']}->{stops[i + 1]['code']}"
                if pk not in pair_shapes:
                    pair_shapes[pk] = skey

        if category == "commuter":
            sclass = route_long
            tname = f"{route_long} {ka_no}"
        elif category == "mrt":
            sclass = "MRT Jakarta"
            tname = f"MRT Jakarta {ka_no}"
        elif category == "whoosh":
            sclass = "Whoosh"
            tname = f"Whoosh {ka_no}"
        elif category == "lrt":
            if prefix == "LRT_PALEMBANG":
                sclass = "LRT Sumsel"
                tname = f"LRT Sumsel {ka_no}"
            elif prefix == "LRT_JAKARTA":
                sclass = "LRT Jakarta"
                tname = f"LRT Jakarta {ka_no}"
            else:
                sclass = f"LRT Jabodebek ({route.get('route_short_name', '')})".strip()
                tname = f"LRT {route.get('route_short_name', 'Jabodebek')} {ka_no}"
        else:
            sclass = route_long
            tname = f"{route_long} {ka_no}"

        path_codes = [s["code"] for s in stops]
        corridor = infer_corridor(category, path_codes, daop_map, origin, dest)
        line_color = get_line_color(category, sclass, route_id=t["route_id"], origin=origin)

        item = {
            "id": f"{prefix}-{tid}",
            "kaNumber": ka_no,
            "name": tname,
            "category": category,
            "serviceClass": sclass,
            "relation": f"{origin}-{dest}",
            "origin": origin,
            "destination": dest,
            "originName": stations_map[origin]["name"],
            "destinationName": stations_map[dest]["name"],
            "depTime": dep_time,
            "arrTime": arr_time,
            "facultative": False,
            "days": days,
            "maxSpeedKmh": get_max_speed(category, sclass),
            "lineColor": line_color,
            "corridor": corridor,
            "stops": stops,
        }
        dedup[sig] = item

    return list(dedup.values())


def main():
    print("Building stations...")
    stations_out, stations_map, krl_gtfs_to_code, urban_gtfs_to_code = build_stations()
    print(f"  Stations: {len(stations_out)}")

    print("Building rail graph...")
    adj = build_rail_graph(stations_map)
    print(f"  Graph nodes: {len(adj)}, edges: {sum(len(v) for v in adj.values()) // 2}")

    print("Processing rekapangapeka2026.html...")
    jj, lk, cm_yk, br, unresolved = process_java_gapeka(stations_map, adj)
    print(f"  Java GAPEKA -> intercity={len(jj)}, local+airport={len(lk)}, commuter_yk={len(cm_yk)}, freight={len(br)}, unresolved={len(unresolved)}")
    if unresolved:
        print("  Unresolved:", unresolved[:10])

    print("Processing Sumatra trains (national-gapeka.json)...")
    sum_ic, sum_lk = process_sumatra_gapeka(stations_map, adj)
    print(f"  Sumatra -> intercity={len(sum_ic)}, local+airport={len(sum_lk)}")

    shapes_out = {}
    pair_shapes = {}

    print("Processing GTFS feeds...")
    krl_trips = process_gtfs_feed(
        "krl-jabodetabek.zip", "KRL", "commuter", krl_gtfs_to_code, stations_map, shapes_out, pair_shapes, "COMMUTER"
    )
    mrt_trips = process_gtfs_feed(
        "mrt-jakarta.zip", "MRT", "mrt",
        {sid: code for (zn, sid), code in urban_gtfs_to_code.items() if zn == "mrt-jakarta.zip"},
        stations_map, shapes_out, pair_shapes, "MRT",
    )
    whoosh_trips = process_gtfs_feed(
        "whoosh.zip", "WHOOSH", "whoosh",
        {sid: code for (zn, sid), code in urban_gtfs_to_code.items() if zn == "whoosh.zip"},
        stations_map, shapes_out, pair_shapes, "WHOOSH",
    )
    lrt_jbd_trips = process_gtfs_feed(
        "lrt-jabodebek.zip", "LRTJ", "lrt",
        {sid: code for (zn, sid), code in urban_gtfs_to_code.items() if zn == "lrt-jabodebek.zip"},
        stations_map, shapes_out, pair_shapes, "LRT",
    )
    lrt_jkt_trips = process_gtfs_feed(
        "lrt-jakarta.zip", "LRTJKT", "lrt",
        {sid: code for (zn, sid), code in urban_gtfs_to_code.items() if zn == "lrt-jakarta.zip"},
        stations_map, shapes_out, pair_shapes, "LRT",
    )
    lrt_plm_trips = process_gtfs_feed(
        "lrt-palembang.zip", "LRTPLM", "lrt",
        {sid: code for (zn, sid), code in urban_gtfs_to_code.items() if zn == "lrt-palembang.zip"},
        stations_map, shapes_out, pair_shapes, "LRT",
    )
    print(
        f"  GTFS -> KRL={len(krl_trips)}, MRT={len(mrt_trips)}, Whoosh={len(whoosh_trips)}, "
        f"LRT_Jbd={len(lrt_jbd_trips)}, LRT_Jkt={len(lrt_jkt_trips)}, LRT_Plm={len(lrt_plm_trips)}"
    )

    schedules_intercity = jj + sum_ic
    schedules_local = lk + sum_lk
    schedules_commuter = krl_trips + cm_yk
    schedules_urban = mrt_trips + lrt_jbd_trips + lrt_jkt_trips + lrt_plm_trips + whoosh_trips
    schedules_freight = br

    all_trains = schedules_intercity + schedules_local + schedules_commuter + schedules_urban + schedules_freight

    # Verify zero dangling station codes
    dangling = set()
    for t in all_trains:
        if t["origin"] not in stations_map:
            dangling.add(t["origin"])
        if t["destination"] not in stations_map:
            dangling.add(t["destination"])
        for st in t["stops"]:
            if st["code"] not in stations_map:
                dangling.add(st["code"])
    if dangling:
        raise RuntimeError(f"Dangling station codes found: {sorted(dangling)}")

    # Count breakdowns for meta.json
    cat_counts = defaultdict(int)
    for t in all_trains:
        cat_counts[t["category"]] += 1

    sumatra_count = len(sum_ic) + len(sum_lk) + len(lrt_plm_trips)

    meta = {
        "edition": "GAPEKA 2026",
        "regulation": "KP-DJKA No. 116 Tahun 2026 + GTFS 2026-2027",
        "effectiveDate": "2026-12-01",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "stations": len(stations_out),
            "trains": len(all_trains),
            "intercity": cat_counts["intercity"],
            "local": cat_counts["local"],
            "commuter": cat_counts["commuter"],
            "mrt": cat_counts["mrt"],
            "lrt": cat_counts["lrt"],
            "whoosh": cat_counts["whoosh"],
            "airport": cat_counts["airport"],
            "freight": cat_counts["freight"],
            "sumatra": sumatra_count,
        },
    }

    outputs = {
        "stations.json": stations_out,
        "schedules-intercity.json": schedules_intercity,
        "schedules-local.json": schedules_local,
        "schedules-commuter.json": schedules_commuter,
        "schedules-urban.json": schedules_urban,
        "schedules-freight.json": schedules_freight,
        "meta.json": meta,
    }
    for fname, payload in outputs.items():
        p = OUT_DIR / fname
        with open(p, "w", encoding="utf-8") as f:
            json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
        print(f"  Wrote {p.relative_to(ROOT)} ({p.stat().st_size / 1024:.1f} KB)")

    gtfs_shapes_path = RAW_DIR / "gtfs-shapes.json"
    with open(gtfs_shapes_path, "w", encoding="utf-8") as f:
        json.dump({"shapes": shapes_out, "pairShapes": pair_shapes}, f, separators=(",", ":"))
    print(f"  Wrote {gtfs_shapes_path.relative_to(ROOT)} ({gtfs_shapes_path.stat().st_size / 1024:.1f} KB, {len(shapes_out)} shapes, {len(pair_shapes)} pair mappings)")
    print("Meta:", json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
