# RRE-23f — Exact actual-feature integration diagnostic

One new procedural sheet, family 16, seed 39131+7919*16, shift [1.2,-.7], selected M1 (multiple MC), N1S1 (single NR slot). Three PRESCRIBED distributions over the same 169 translation grid and identical raster: narrow sigma .45 around actual shift; broad sigma 1.25; bimodal equal unnormalized peaks sigma .4 at actual shift and [-1.8,1.2]. Distributions are controlled stress inputs, not inferred from pixels or calibrated; centers use known generation truth. Exact discrete integration of actual pinned SRE and CPAS features versus centroid and stratified approximations; 1/5/9/17 representative nodes (degenerate duplicate nodes may collapse). Use fixed augmented training/calibration from checkpoint 5 and existing models; no fitting on current sheet. Actual 74 CPAS features computed, eight consumed features retained compactly; reconstructed sparse original indices for fitting. Reference blank enrollment and patches cached; no actual device timing. Three distributions reuse same two response groups, not six independent responses. Exact discrete integration is numerical reference, not truth of physical geometry or a claim of calibrated confidence. No independent qualification. At nominal .95 compare decisions to exact sum and true marks.

```json
{
  "narrow": {
    "sre": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.005234828680377815,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.005205257760979463,
        "maxTV": 0.010410348042184353,
        "meanNLL": 0.0000023904738952783355,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.003797176064090777,
        "maxTV": 0.007594019468363135,
        "meanNLL": 0.001412646917551891,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.013912082784294623,
        "maxTV": 0.027823973832611898,
        "meanNLL": 0.01949456560394246,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.003003438969694944,
        "maxTV": 0.00600677419504984,
        "meanNLL": 0.0022090547981106906,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.013006325572394395,
        "maxTV": 0.02601263330705725,
        "meanNLL": 0.01855386029364603,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.0003914241682692406,
        "maxTV": 0.000782801776594261,
        "meanNLL": 0.005613898021842261,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.0001435888146773432,
        "maxTV": 0.0002871254463584764,
        "meanNLL": 0.005379883368450587,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    },
    "cpas": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.00015532867684289693,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.00015483210254100825,
        "maxTV": 0.00030520155091395926,
        "meanNLL": 4.7325724983186345e-7,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.00015279106500652948,
        "maxTV": 0.00030225396235365455,
        "meanNLL": 0.000002514297924958104,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.0001541245938212812,
        "maxTV": 0.00030466660194243414,
        "meanNLL": 0.0000011807666303729023,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.00015257463607372792,
        "maxTV": 0.0003021501243877297,
        "meanNLL": 0.0000027307273692329354,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.00015345791183571714,
        "maxTV": 0.00030373255560553193,
        "meanNLL": 0.000001847449520832419,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.00015214121209537501,
        "maxTV": 0.0003017547005189098,
        "meanNLL": 0.000003164152609031189,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.00015164715380474542,
        "maxTV": 0.00030090533661909503,
        "meanNLL": 0.0000036582127915330204,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    },
    "joint": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.00023916311472714448,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.00023714605766622334,
        "maxTV": 0.0004704571009637306,
        "meanNLL": 0.000001961646406364831,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.00022027950290243737,
        "maxTV": 0.0004386614278977445,
        "meanNLL": 0.000018828461829661092,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.00022665301075017934,
        "maxTV": 0.00045231060322716455,
        "meanNLL": 0.000012454784860507984,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.00021739632550266103,
        "maxTV": 0.00043382577171513666,
        "meanNLL": 0.00002171172531364938,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.00022010669490559322,
        "maxTV": 0.0004393789088563342,
        "meanNLL": 0.00001900126175701384,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.00020621511702642364,
        "maxTV": 0.0004120749289703025,
        "meanNLL": 0.00003289345488817325,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.00020432343131814647,
        "maxTV": 0.0004082840889081354,
        "meanNLL": 0.0000347852552308758,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    },
    "jointANN": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.03860085968581331,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.005856275643999932,
        "maxTV": 0.010308386941651287,
        "meanNLL": 0.03252749085965087,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.004706696197505303,
        "maxTV": 0.008854640549729155,
        "meanNLL": 0.033715454312273754,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.004882223850494413,
        "maxTV": 0.009123166978192973,
        "meanNLL": 0.033534014636974425,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.0043999787102122845,
        "maxTV": 0.008465111278411517,
        "meanNLL": 0.03403266683808261,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.004583290377863356,
        "maxTV": 0.008758297768642419,
        "meanNLL": 0.03384312533333995,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.0038998593537669067,
        "maxTV": 0.007606937821217617,
        "meanNLL": 0.03455000291757436,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.003812741371294698,
        "maxTV": 0.007424668387863383,
        "meanNLL": 0.034640149293491435,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    },
    "mixture": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.00268862265539903,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.0026799831769375336,
        "maxTV": 0.005357774796549241,
        "meanNLL": 0.0000014318646721717185,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.001974851174441893,
        "maxTV": 0.003948136715358397,
        "meanNLL": 0.000707083173623455,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.006880761736357344,
        "maxTV": 0.01375965386076465,
        "meanNLL": 0.009652875939162423,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.0015779576899440683,
        "maxTV": 0.00315446215971887,
        "meanNLL": 0.001104675018597576,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.006428016668161425,
        "maxTV": 0.012854450621155696,
        "meanNLL": 0.009191808473552145,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.0001924062210441054,
        "maxTV": 0.0003835310134863156,
        "meanNLL": 0.002800658224289425,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.000050804561156999716,
        "maxTV": 0.00010038991421107817,
        "meanNLL": 0.002684541967670796,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    },
    "geometric": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.00015466683983065172,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid1": {
        "meanTV": 0.0001541929518124788,
        "maxTV": 0.0003079062645193292,
        "meanNLL": 4.500917941056418e-7,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.00011735666057461475,
        "maxTV": 0.00023445594489930263,
        "meanNLL": 0.000037287753265555824,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.00009009542220010438,
        "maxTV": 0.0001800217587247593,
        "meanNLL": 0.00006455174767129571,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.00010812374875302846,
        "maxTV": 0.00021608725936651604,
        "meanNLL": 0.00004652142947160922,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified9": {
        "meanTV": 0.00007826766021364673,
        "maxTV": 0.0001563872560812477,
        "meanNLL": 0.00007638116766820016,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.00007969258790156873,
        "maxTV": 0.00015930717856177965,
        "meanNLL": 0.00007495602004078807,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified17": {
        "meanTV": 0.00007558790384813587,
        "maxTV": 0.00015109189940608662,
        "meanNLL": 0.00007906133384419962,
        "decisionChanges": 0,
        "correct": 1,
        "wrong": 0,
        "review": 1
      }
    }
  },
  "broad": {
    "sre": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.06360804805050094,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.059727938906300515,
        "maxTV": 0.11945483198325138,
        "meanNLL": 4.749640766235979e-7,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.05906977843797461,
        "maxTV": 0.11813932769265965,
        "meanNLL": 0.000659092049167086,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.028742004615990368,
        "maxTV": 0.05748370193855085,
        "meanNLL": 0.032161961493960875,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.02636792323036516,
        "maxTV": 0.0527354777912159,
        "meanNLL": 0.04537896363928926,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.03630172816213183,
        "maxTV": 0.07260301918133255,
        "meanNLL": 0.023993240280763006,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.012668713929133768,
        "maxTV": 0.025337320235688875,
        "meanNLL": 0.04943416514053358,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.021767492965889076,
        "maxTV": 0.04353494945381719,
        "meanNLL": 0.03948267741135167,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "cpas": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.0698389811339342,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.06525920920588944,
        "maxTV": 0.12929999062341427,
        "meanNLL": 4.948845274734383e-7,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.03492964469278501,
        "maxTV": 0.06924912459407927,
        "meanNLL": 0.03126948212526276,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.05218972721705557,
        "maxTV": 0.10327500010763077,
        "meanNLL": 0.013242303208200891,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.013282724339027533,
        "maxTV": 0.0260131126545196,
        "meanNLL": 0.054843302875865224,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.030749794932892646,
        "maxTV": 0.060695434996534174,
        "meanNLL": 0.03617355913738125,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.010657466479373788,
        "maxTV": 0.021179364435931318,
        "meanNLL": 0.05777485099771264,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.015215841717924368,
        "maxTV": 0.030180445858038613,
        "meanNLL": 0.05269591402707622,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "joint": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.09290667652007256,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.08478811321325519,
        "maxTV": 0.16952846806076566,
        "meanNLL": 0.0000019729428737404086,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.07358978374528559,
        "maxTV": 0.14716386742554727,
        "meanNLL": 0.011333866570063267,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.08079987841081403,
        "maxTV": 0.16157526480018658,
        "meanNLL": 0.004006106001688043,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.0385165502078852,
        "maxTV": 0.07702045760587944,
        "meanNLL": 0.04994230035540004,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.04927511606052605,
        "maxTV": 0.098537890415799,
        "meanNLL": 0.037556052629970166,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.016919224572200627,
        "maxTV": 0.03383460635831787,
        "meanNLL": 0.07293868455796591,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.035874157307808616,
        "maxTV": 0.07174380038419859,
        "meanNLL": 0.0514753933894836,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "jointANN": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.25911485547296986,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.18231509368964988,
        "maxTV": 0.33153218998204925,
        "meanNLL": 0.032415104141950965,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.04263894757484247,
        "maxTV": 0.06972180987268983,
        "meanNLL": 0.1989839955535266,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.060481237004893294,
        "maxTV": 0.10061357850527705,
        "meanNLL": 0.17509902778231845,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.021032835098469614,
        "maxTV": 0.0325824057461324,
        "meanNLL": 0.2571561769768516,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.02385590634034875,
        "maxTV": 0.035029546535946275,
        "meanNLL": 0.2332781786977366,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.01797897802394281,
        "maxTV": 0.033080563600205136,
        "meanNLL": 0.23229439569363994,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.012723696487085755,
        "maxTV": 0.02078596956155885,
        "meanNLL": 0.27319044660234404,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "mixture": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.06671552085931085,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.06249357405609513,
        "maxTV": 0.12437741130333299,
        "meanNLL": 4.849242949754613e-7,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.04699969987803298,
        "maxTV": 0.09369422614336963,
        "meanNLL": 0.015734678614156637,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.040460599674655734,
        "maxTV": 0.08036887799859077,
        "meanNLL": 0.022612111508168206,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.019639649428505032,
        "maxTV": 0.03900330861510226,
        "meanNLL": 0.05009025865790072,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.033325496443373855,
        "maxTV": 0.06624870353218604,
        "meanNLL": 0.030047549741853478,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.01165932447657266,
        "maxTV": 0.02325081903875291,
        "meanNLL": 0.05358922763624173,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.018488725195572618,
        "maxTV": 0.0368518498412206,
        "meanNLL": 0.04604872630976107,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "geometric": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.049973947882895,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.04755822572858258,
        "maxTV": 0.09510103641190654,
        "meanNLL": 2.4001536299769635e-7,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.04584096267324994,
        "maxTV": 0.09167140749575498,
        "meanNLL": 0.0017217574898894439,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "stratified5": {
        "meanTV": 0.04597868370869824,
        "maxTV": 0.09194604551777659,
        "meanNLL": 0.0015822760285743726,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid9": {
        "meanTV": 0.02374449138789397,
        "maxTV": 0.04748191317875467,
        "meanNLL": 0.027632106977211232,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.03689025358196771,
        "maxTV": 0.07377201354214373,
        "meanNLL": 0.010784088755238749,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid17": {
        "meanTV": 0.012425394539759266,
        "maxTV": 0.024848605056077052,
        "meanNLL": 0.03642809579020655,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.021144788371158605,
        "maxTV": 0.042285390837729864,
        "meanNLL": 0.027136716302416774,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    }
  },
  "bimodal": {
    "sre": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.2033395064068738,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.16641476047898557,
        "maxTV": 0.33282929866229327,
        "meanNLL": 0.0006567864306105741,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.03549318019697738,
        "maxTV": 0.07098630948834861,
        "meanNLL": 0.2552320162527115,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.054309016489703356,
        "maxTV": 0.10861798404629777,
        "meanNLL": 0.12778438698137762,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.051708739135014344,
        "maxTV": 0.10341738436227746,
        "meanNLL": 0.2876889293865263,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.0527585625059033,
        "maxTV": 0.10551703836039225,
        "meanNLL": 0.28960492954245665,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.01757446263454346,
        "maxTV": 0.035148847739666964,
        "meanNLL": 0.2304552571737928,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.019305151020038613,
        "maxTV": 0.03861024440358331,
        "meanNLL": 0.2332068814664395,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "cpas": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.2533995192021482,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.06169544118593827,
        "maxTV": 0.12223210690190842,
        "meanNLL": 0.17392193711982837,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid5": {
        "meanTV": 0.0015593876486468337,
        "maxTV": 0.002923855999206896,
        "meanNLL": 0.25106856898471797,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.00365986182839384,
        "maxTV": 0.0071689269815990615,
        "meanNLL": 0.25868952456715,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.000221101878419193,
        "maxTV": 0.0004100799995335446,
        "meanNLL": 0.25367236579914937,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.00037574053548279044,
        "maxTV": 0.0007285440166771512,
        "meanNLL": 0.2538939682498332,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.0005087555658418126,
        "maxTV": 0.0010022864707431452,
        "meanNLL": 0.2540160706526754,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.0009192696695492655,
        "maxTV": 0.0017982337274346813,
        "meanNLL": 0.2519157497644498,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "joint": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.30515270370201264,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.13095829703975725,
        "maxTV": 0.2618655497140435,
        "meanNLL": 0.11269697304288587,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid5": {
        "meanTV": 0.003516290035043286,
        "maxTV": 0.007032019163315048,
        "meanNLL": 0.31166745273932367,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.0022803349514579924,
        "maxTV": 0.00455990481907078,
        "meanNLL": 0.3009725240815268,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.008274866335144225,
        "maxTV": 0.016549265415347868,
        "meanNLL": 0.32054292976979765,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.008139267096939603,
        "maxTV": 0.016277134630431296,
        "meanNLL": 0.3202228810576492,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.0030169215709396494,
        "maxTV": 0.006033499564794457,
        "meanNLL": 0.31053825568477983,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.0027483248340286546,
        "maxTV": 0.005496452715524019,
        "meanNLL": 0.31011802037885977,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "jointANN": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.3146857421432374,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.17760477332191388,
        "maxTV": 0.3393501927628141,
        "meanNLL": 0.7873577110879327,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid5": {
        "meanTV": 0.0010470260229853592,
        "maxTV": 0.0018267296898147709,
        "meanNLL": 0.3132933439526054,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.005582881257291051,
        "maxTV": 0.010469652450506703,
        "meanNLL": 0.30580771532438256,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.0035255912488608835,
        "maxTV": 0.006081207176133902,
        "meanNLL": 0.319624582136967,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.003224112033868468,
        "maxTV": 0.005286163493052621,
        "meanNLL": 0.3188077912044602,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.0005608839607855437,
        "maxTV": 0.0008325207677910987,
        "meanNLL": 0.3138088681421492,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.0006269339173424989,
        "maxTV": 0.0011094027726944223,
        "meanNLL": 0.31365930991287005,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "mixture": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.22776902388976558,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.11152904508188868,
        "maxTV": 0.22247859128095424,
        "meanNLL": 0.07986175387428604,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid5": {
        "meanTV": 0.017453526656069154,
        "maxTV": 0.034809575482174754,
        "meanNLL": 0.25314294702403056,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.025621387449070082,
        "maxTV": 0.05116737895034394,
        "meanNLL": 0.18903675691346575,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.025954858417657323,
        "maxTV": 0.051893627328428976,
        "meanNLL": 0.27037279460517916,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.026560497562279715,
        "maxTV": 0.053109519208921444,
        "meanNLL": 0.2714112710499504,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.009003834245287478,
        "maxTV": 0.018000024256185312,
        "meanNLL": 0.24210865200988935,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.009268289917394782,
        "maxTV": 0.01851642782005733,
        "meanNLL": 0.24248293385033548,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    },
    "geometric": {
      "exact": {
        "meanTV": 0,
        "maxTV": 0,
        "meanNLL": 0.22728457789220208,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid1": {
        "meanTV": 0.1719388281204492,
        "maxTV": 0.34387046596390725,
        "meanNLL": 0.010824084322377045,
        "decisionChanges": 1,
        "correct": 1,
        "wrong": 0,
        "review": 1
      },
      "centroid5": {
        "meanTV": 0.015550343520912127,
        "maxTV": 0.031100629140622702,
        "meanNLL": 0.25130246787631794,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified5": {
        "meanTV": 0.020465018706964384,
        "maxTV": 0.040929889495484456,
        "meanNLL": 0.19603927674748564,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid9": {
        "meanTV": 0.028698341180466363,
        "maxTV": 0.05739651909220429,
        "meanNLL": 0.27467380516704215,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified9": {
        "meanTV": 0.027777640962082305,
        "maxTV": 0.055555090473737495,
        "meanNLL": 0.27308193535319164,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "centroid17": {
        "meanTV": 0.009413001796229859,
        "maxTV": 0.018825895677425552,
        "meanNLL": 0.24233860471293844,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      },
      "stratified17": {
        "meanTV": 0.007317963354823644,
        "maxTV": 0.014635820131475772,
        "meanNLL": 0.23894820751284526,
        "decisionChanges": 0,
        "correct": 0,
        "wrong": 0,
        "review": 2
      }
    }
  }
}
```
