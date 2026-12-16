/**
 * Static English copy for every flag id: a title, a plain explanation and one question the user can ask.
 * Used as the default title sent to the explain prompt, and as the fallback when the explain step fails.
 * Wording rule: say "commonly causes disputes", never "illegal" or "invalid" (PRD section 10).
 */
export type FlagCopy = { title: string; explanation: string; question: string };

function unfair(clause: string, question: string): FlagCopy {
  return {
    title: `The ${clause} may be unfair to you`,
    explanation: `The ${clause} looks one-sided against the tenant. Terms like this commonly cause disputes, so it is worth asking for a change before you sign.`,
    question,
  };
}

function unfairPcm(clause: string, question: string): FlagCopy {
  return {
    title: `Di ${clause} fit no fair you`,
    explanation: `Di ${clause} be like say e favour landlord pass tenant. Dis kind term dey cause wahala, so e good make you ask make dem change am before you sign.`,
    question,
  };
}

export const flagCopy: Record<string, FlagCopy> = {
  // ---- Tenancy ----
  'T-PARTIES-MISSING': {
    title: 'Landlord or tenant name is missing',
    explanation:
      'The agreement does not clearly name both the landlord and the tenant. Without full names it can be hard to show who agreed to what.',
    question: 'Can we write the full names of the landlord and the tenant on the agreement?',
  },
  'T-PROPERTY-VAGUE': {
    title: 'Property is not clearly described',
    explanation:
      'The agreement does not give a full address or unit for the property. A vague description commonly causes disputes about what was rented.',
    question: 'Can we add the full address and the flat or unit number to the agreement?',
  },
  'T-DURATION-MISSING': {
    title: 'Length of the tenancy is missing',
    explanation:
      'The agreement does not clearly say how long the tenancy lasts, so it is unclear when it ends and when rent is next due.',
    question: 'How long is this tenancy, and can we write the length into the agreement?',
  },
  'T-START-DATE-MISSING': {
    title: 'Start date is missing',
    explanation:
      'The agreement does not say when the tenancy starts. Without a start date it is hard to work out when rent is due and when the tenancy ends.',
    question: 'What date does the tenancy start, and can we write it into the agreement?',
  },
  'T-ADVANCE-EXCESSIVE': {
    title: "More than one year's rent asked upfront",
    explanation:
      "The agreement asks for more than one year's rent in advance. That is a lot of money to risk at once, and some states, such as Lagos, set limits on rent demanded in advance.",
    question: "Can I pay one year's rent now, or less, and pay the rest when it is due?",
  },
  'T-CONTRADICTION': {
    title: 'Some terms contradict each other',
    explanation:
      'Two parts of the agreement do not agree, for example rent is demanded for longer than the tenancy lasts. Terms that conflict commonly cause disputes about what was really agreed.',
    question: 'Which of these terms is correct, and can we fix the agreement so they match?',
  },
  'T-DEPOSIT-NONREFUNDABLE': {
    title: 'Deposit may not be refunded',
    explanation:
      'The agreement says the caution deposit will not be refunded, or that the landlord may use it for anything. A deposit is usually there to cover damage and should come back when you leave.',
    question: 'Can we agree in writing that the deposit is refunded when I leave, less only the cost of damage I caused?',
  },
  'T-REPAIRS-STRUCTURAL': {
    title: 'You may pay for major or existing repairs',
    explanation:
      'This clause makes the tenant pay for structural or major repairs, or for defects that were already there. Those costs can be very high and commonly cause disputes.',
    question: 'Can we agree that the landlord pays for structural repairs and for anything that was faulty before I moved in?',
  },
  'T-FEES-EXCESSIVE': {
    title: 'High agency, legal or extra fees',
    explanation:
      'The fees on top of rent look high, or include extra levies. Agency and legal fees are commonly about 10% of the yearly rent each, and some states, such as Lagos, set limits.',
    question: 'What is each fee for, how was it worked out, and can I get a receipt for each one?',
  },
  'T-NO-RECEIPT': {
    title: 'Cash payment or no receipt',
    explanation:
      'The agreement asks for cash or says no receipt will be given. Without a receipt it is hard to prove that you paid.',
    question: 'Can I pay by bank transfer, and will you give me a signed receipt for every payment?',
  },
  'T-ENTRY-NO-NOTICE': {
    title: 'Landlord can enter without notice',
    explanation:
      'The agreement lets the landlord or agent enter the property at any time or without telling you first. This commonly causes disputes about privacy and safety.',
    question: 'Can we agree that you give me notice, for example 24 hours, before you come in, except in an emergency?',
  },
  'T-TERMINATION-FORFEIT': {
    title: 'Landlord can end early and keep your rent',
    explanation:
      'This clause lets the landlord end the tenancy early without refunding the rent you already paid for the time left. That could cost you a lot of money.',
    question: 'If the tenancy ends early, will the rent for the unused months be refunded, and can we write that down?',
  },
  'T-NOTICE-UNEQUAL': {
    title: 'Notice periods are very different',
    explanation:
      'The landlord and the tenant must give very different amounts of notice. One side could end the tenancy much faster than the other.',
    question: 'Can we both give the same amount of notice to end the tenancy?',
  },
  'T-AUTO-RENEW': {
    title: 'Renews automatically at a rent the landlord sets',
    explanation:
      'The tenancy renews by itself, and the new rent is decided by the landlord alone. You could be held to a higher rent you never agreed to.',
    question: 'Can we agree that renewal and any new rent need both of us to agree in writing?',
  },
  'T-RIGHTS-WAIVED': {
    title: 'You give up the right to go to court',
    explanation:
      "This clause says the tenant cannot go to court or a tribunal, or that the landlord's decision is final. Giving up those options can leave you with nowhere to take a complaint.",
    question: 'Can we remove this clause, so that either of us can take a dispute to court or a tribunal if needed?',
  },
  'T-RESTRICTIONS-UNUSUAL': {
    title: 'Unusual rules about your personal life',
    explanation:
      'The agreement limits things like visitors, guests, cooking or the times you come home. Rules like these go beyond looking after the property and commonly cause disputes.',
    question: 'Can we remove or soften these rules, and write down exactly what is and is not allowed?',
  },
  'T-PRIOR-BILLS': {
    title: "You may pay the last occupant's bills",
    explanation:
      'This clause makes the tenant pay bills or debts from before the tenancy, such as old electricity or water bills. Those debts belong to whoever ran them up.',
    question: 'Can we agree that I pay only bills from my own tenancy, and can we read the meters on the day I move in?',
  },

  // ---- Tenancy: fallback judgement (a clause the model found clearly unfair that no rule covers) ----
  'T-UNFAIR-RENT-REVIEW': unfair('rent review clause', 'Can we change the rent review clause so it is fair to both of us?'),
  'T-UNFAIR-DEPOSIT': unfair('deposit clause', 'Can we change the deposit terms so they are fair to both of us?'),
  'T-UNFAIR-REPAIRS': unfair('repairs clause', 'Can we agree a fair split of who pays for which repairs?'),
  'T-UNFAIR-NOTICE': unfair('notice clause', 'Can we agree a notice period that is fair to both of us?'),
  'T-UNFAIR-ADVANCE': unfair('advance payment terms', 'Can we agree a fairer amount to pay upfront?'),
  'T-UNFAIR-FEES': unfair('fees clause', 'What is each fee for, and can we agree fairer fees?'),
  'T-UNFAIR-PAYMENT': unfair('payment terms', 'Can we agree payment terms that protect both of us, with a receipt each time?'),
  'T-UNFAIR-ENTRY': unfair('entry clause', 'Can we agree when and how you may enter the property?'),
  'T-UNFAIR-TERMINATION': unfair('termination clause', 'Can we change how the tenancy can be ended so it is fair to both of us?'),
  'T-UNFAIR-RENEWAL': unfair('renewal clause', 'Can we agree renewal terms that need both of us to agree?'),
  'T-UNFAIR-DISPUTE': unfair('disputes clause', 'Can we agree a fair way to settle disputes?'),
  'T-UNFAIR-RESTRICTIONS': unfair('house rules', 'Can we remove or soften these rules?'),
  'T-UNFAIR-UTILITIES': unfair('bills clause', 'Can we agree that I pay only the bills from my own use?'),
  'T-RENT-MISSING': {
    title: 'Rent amount or payment schedule is missing',
    explanation:
      'The agreement does not clearly state how much rent is due or how often it is paid. This commonly causes disputes about money owed.',
    question: 'Can we write the exact rent and how often it is paid into the agreement?',
  },
  'T-RENT-DISCRETION': {
    title: 'Landlord can raise rent at will',
    explanation:
      'This clause lets the landlord change the rent without your agreement. Rent changes that one side decides alone commonly cause disputes.',
    question: 'Can we agree in writing how often rent can be reviewed and by how much?',
  },
  'T-NOTICE-MISSING': {
    title: 'No notice period stated',
    explanation:
      'The agreement does not say how much notice either side must give to end the tenancy. You could be asked to leave with very little warning.',
    question: 'How much notice will each of us give before ending the tenancy, and can we put it in writing?',
  },
  'T-NOTICE-SHORT': {
    title: 'Very short notice period',
    explanation:
      'The notice period is less than one month for a yearly tenancy. That may not give you enough time to find a new place.',
    question: 'Can we agree a longer notice period, of at least one month, in writing?',
  },
  'T-DEPOSIT-UNCLEAR': {
    title: 'Deposit refund terms are unclear',
    explanation:
      'A deposit or caution fee is mentioned, but the agreement does not say when or how it will be returned. This commonly causes disputes when the tenancy ends.',
    question: 'When and how will the deposit be returned, and what can be deducted from it?',
  },
  'T-REPAIRS-UNCLEAR': {
    title: 'No statement on who pays for repairs',
    explanation:
      'The agreement does not say who pays for repairs or maintenance. Repair costs commonly cause disputes between landlords and tenants.',
    question: 'Who pays for repairs, and can we write that into the agreement?',
  },
  'T-SIG-LANDLORD': {
    title: 'Landlord signature is missing',
    explanation:
      'There is no landlord signature on the agreement. An unsigned agreement is harder to rely on if a disagreement comes up.',
    question: 'Will the landlord sign the agreement before I pay?',
  },
  'T-SIG-TENANT': {
    title: 'Tenant signature is missing',
    explanation:
      'There is no tenant signature on the agreement. Both sides signing shows that both agreed to the same terms.',
    question: 'Can we both sign the same copy of the agreement?',
  },
  'T-WITNESS-MISSING': {
    title: 'No witness name or signature',
    explanation:
      'The agreement has no witness name or signature, or a witness space is left blank. A witness helps confirm that the agreement was signed.',
    question: 'Can someone we both trust witness the signing and write their name?',
  },
  'T-DATE-MISSING': {
    title: 'Agreement is not dated',
    explanation:
      'The agreement does not show the date it was made. Dates matter for working out when rent and notice periods begin.',
    question: 'Can we write the date on the agreement when we sign it?',
  },

  // ---- Sale ----
  'S-SELLER-MISSING': {
    title: 'Seller name is missing',
    explanation:
      'The document does not clearly name the seller. Without a full name it is hard to check who you are paying.',
    question: "Can the seller's full name be written on the document?",
  },
  'S-SELLER-CAPACITY': {
    title: 'Seller acts for someone else without proof of authority',
    explanation:
      'The seller signs as a representative, agent or similar, and no document showing their authority to sell is mentioned. This commonly causes disputes, especially with family land.',
    question: 'Can you show me the document that authorises you to sell this land, signed by the family or the owner?',
  },
  'S-BUYER-MISSING': {
    title: 'Buyer name is missing',
    explanation:
      'The document does not clearly name the buyer. Your name should be on any document that records your payment.',
    question: 'Can my full name be written on the document as the buyer?',
  },
  'S-PROPERTY-VAGUE': {
    title: 'Plot is not clearly described',
    explanation:
      'The document does not clearly give the plot size, location or boundaries. Vague boundaries commonly cause disputes with neighbours and other buyers.',
    question: 'Can we add the plot size, exact location and boundary details from the survey plan?',
  },
  'S-PRICE-MISSING': {
    title: 'Price is missing or does not match',
    explanation:
      'The document does not state the total price clearly, or the amount paid does not match the total. This commonly causes disputes about what is still owed.',
    question: 'Can we write the total price and the amount paid so they clearly match?',
  },
  'S-PAYMENT-PARTIAL': {
    title: 'Part payment with no balance terms',
    explanation:
      'The document shows a part payment but does not say how or when the balance will be paid. This commonly causes disputes about the remaining money.',
    question: 'Can we write down the balance amount and the dates it will be paid?',
  },
  'S-TITLE-NOT-REFERENCED': {
    title: 'No title document or survey plan mentioned',
    explanation:
      'The document does not mention a title document, registration number or survey plan number. These help you check that the seller owns the land.',
    question: 'Which title document and survey plan number cover this land, and can I see the originals?',
  },
  'S-SURVEY-PLAN-MISSING': {
    title: 'No survey plan is mentioned',
    explanation:
      'The document mentions a title but no survey plan number. The survey plan shows exactly where the land is and how big it is.',
    question: 'What is the survey plan number for this land, and can I see the original plan?',
  },
  'S-PAYMENT-NOT-ITEMISED': {
    title: 'Payment is not broken down',
    explanation:
      'The document puts the land price and other charges together, or lists charges without amounts. Without a breakdown it is hard to know what you paid for.',
    question: 'Can you write down the land price and each other charge separately, with the amount for each?',
  },
  'S-CONSENT-NOT-MENTIONED': {
    title: "Governor's consent is not mentioned",
    explanation:
      "This deed of assignment does not mention the governor's consent. In many states a transfer needs that consent before it is recognised.",
    question: "Who will apply for the governor's consent for this transfer, and who pays for it?",
  },
  'S-SIG-SELLER': {
    title: 'Seller signature is missing',
    explanation:
      'There is no seller signature on the document. A payment record without the seller signing is harder to rely on later.',
    question: 'Will the seller sign this document in front of a witness?',
  },
  'S-WITNESS-MISSING': {
    title: 'Witness name or signature is missing',
    explanation:
      'The document is missing a witness name or signature, or a witness space is left blank. Witnesses help confirm that the sale took place.',
    question: 'Can a witness for each side sign and write their name on the document?',
  },
  'S-DATE-MISSING': {
    title: 'Document is not dated',
    explanation:
      'The document does not show the date it was made. The date matters when checking payments and ownership history.',
    question: 'Can we write the date on the document when it is signed?',
  },

  // ---- Survey plan (compare only) ----
  'V-OWNER-MISSING': {
    title: 'Owner name is not on the survey plan',
    explanation:
      'We could not find the name of the person or family the land was surveyed for. Without it, it is hard to link the plan to the seller.',
    question: 'Whose name is on the original survey plan, and how is that person connected to the seller?',
  },
  'V-PLAN-NUMBER-MISSING': {
    title: 'Survey plan number is missing',
    explanation:
      "We could not find a plan number. The surveyor-general's office uses this number to look up the plan and check it.",
    question: 'What is the survey plan number, and can I see the original plan?',
  },
  'V-SIZE-MISSING': {
    title: 'Plot size is not on the survey plan',
    explanation:
      'We could not find the area of the land on the plan. The size is what you compare with the receipt or deed.',
    question: 'What is the exact area of the land on the survey plan?',
  },
  'V-BEACONS-MISSING': {
    title: 'Beacon numbers are not clear',
    explanation:
      'We could not read beacon numbers or coordinates. A surveyor uses them to find the exact boundaries of the plot on the ground.',
    question: 'Can I get a clearer copy of the survey plan that shows the beacon numbers?',
  },
  'V-SIG-SURVEYOR': {
    title: 'Surveyor signature or stamp is missing',
    explanation:
      'We could not see the signature or stamp of the surveyor who made the plan. That makes it harder to check who prepared it.',
    question: 'Which surveyor prepared this plan, and can I see a signed and stamped copy?',
  },
  'V-NOT-LODGED': {
    title: 'No sign the plan was lodged',
    explanation:
      "We could not see a stamp or note showing the plan was lodged or charted with the state surveyor-general's office. A charted plan is easier to check.",
    question: "Has this plan been charted at the surveyor-general's office, and can I see the record?",
  },

  // ---- Power of attorney or family letter (compare only) ----
  'A-GRANTOR-MISSING': {
    title: 'It is not clear who gave the authority',
    explanation:
      'The letter does not clearly name the owner or family giving the authority. Without it, you cannot check that they own the land.',
    question: 'Who exactly gave this authority, and can I meet them or see their own proof of ownership?',
  },
  'A-ATTORNEY-MISSING': {
    title: 'The person given authority is not named',
    explanation:
      'The letter does not clearly name who may act for the owner or family. It should name the person you are dealing with.',
    question: 'Can you show me where this letter names you as the person allowed to act?',
  },
  'A-PROPERTY-MISSING': {
    title: 'The land is not named in the letter',
    explanation:
      'The letter does not say which land it covers. A letter that does not name the land is hard to link to this sale.',
    question: 'Can the letter be updated to name this land, with its location and size?',
  },
  'A-SALE-NOT-STATED': {
    title: 'Right to sell is not stated clearly',
    explanation:
      'The letter does not clearly say that the person may sell the land or receive payment. Letters that only say "act for" commonly cause disputes about sales.',
    question: 'Can you show me a letter that says clearly that you may sell this land and receive payment?',
  },
  'A-SIG-GRANTOR': {
    title: 'Owner or family signature is missing',
    explanation:
      'We could not see the signature of the owner or family members giving the authority. An unsigned letter is harder to rely on.',
    question: 'Will the owner or the family head and principal members sign the letter in front of a witness?',
  },
  'A-WITNESS-MISSING': {
    title: 'No witness name or signature',
    explanation:
      'The letter has no witness name or signature. A witness helps confirm who signed the letter and when.',
    question: 'Can a witness sign the letter and write their name?',
  },
  'A-DATE-MISSING': {
    title: 'Letter is not dated',
    explanation:
      'The letter does not show the date it was made. The date matters when checking that the authority was given before the sale.',
    question: 'When was this letter signed, and can the date be written on it?',
  },
};

/**
 * Static Nigerian Pidgin copy for the analyze types (tenancy and sale), used when the explain step falls
 * back, so a Pidgin request still gets Pidgin. Not yet reviewed by a native speaker (PRD open question).
 */
export const flagCopyPcm: Record<string, FlagCopy> = {
  // ---- Tenancy ----
  'T-PARTIES-MISSING': {
    title: 'Landlord or tenant name no dey',
    explanation: 'Di agreement no clearly write di full name of landlord and tenant. Without full names, e go hard to show who agree to wetin.',
    question: 'Fit we write di full name of landlord and tenant for di agreement?',
  },
  'T-PROPERTY-VAGUE': {
    title: 'Di house address no clear',
    explanation: 'Di agreement no give full address or flat number for di house. Address wey no clear dey cause wahala about which place dem rent out.',
    question: 'Fit we add di full address and di flat number for di agreement?',
  },
  'T-DURATION-MISSING': {
    title: 'E no talk how long di tenancy go last',
    explanation: 'Di agreement no clearly talk how long di tenancy go last, so e no clear when e go end or when rent go due again.',
    question: 'How long dis tenancy go last, and fit we write am for di agreement?',
  },
  'T-START-DATE-MISSING': {
    title: 'Start date no dey',
    explanation: 'Di agreement no talk when di tenancy go start. Without start date, e go hard to know when rent dey due and when di tenancy go end.',
    question: 'Which date di tenancy go start, and fit we write am for di agreement?',
  },
  'T-RENT-MISSING': {
    title: 'Rent amount or how to pay no dey',
    explanation: 'Di agreement no clearly talk how much rent you go pay or how often. Dis one dey cause wahala about money.',
    question: 'Fit we write di exact rent and how often I go pay am for di agreement?',
  },
  'T-ADVANCE-EXCESSIVE': {
    title: 'Dem dey ask pass one year rent upfront',
    explanation: 'Di agreement dey ask for rent wey pass one year at once. Na big money to risk, and some states like Lagos get limit for how much rent dem fit collect upfront.',
    question: 'Fit I pay one year rent now, or less, and pay di rest when e reach time?',
  },
  'T-CONTRADICTION': {
    title: 'Some terms dey fight each other',
    explanation: 'Two part of di agreement no agree, like say dem dey collect rent for longer time than di tenancy go last. Terms wey dey clash dey cause wahala about wetin una really agree.',
    question: 'Which one of dis terms correct, and fit we fix di agreement make dem match?',
  },
  'T-RENT-DISCRETION': {
    title: 'Landlord fit raise rent anyhow',
    explanation: 'Dis clause allow landlord change di rent anytime wey e like, without asking you. Dis kind thing dey cause wahala between landlord and tenant.',
    question: 'How often una go review di rent, by how much, and fit we write am down?',
  },
  'T-AUTO-RENEW': {
    title: 'E go renew by itself at landlord rent',
    explanation: 'Di tenancy go renew by itself, and na only landlord go decide di new rent. Dem fit hold you to higher rent wey you no agree.',
    question: 'Fit we agree say renewal and any new rent need both of us to agree for writing?',
  },
  'T-NOTICE-MISSING': {
    title: 'Notice period no dey',
    explanation: 'Di agreement no talk how much notice each side go give before di tenancy end. Dem fit tell you make you comot with small warning.',
    question: 'How many months notice we go give each other, and fit we write am inside di agreement?',
  },
  'T-NOTICE-SHORT': {
    title: 'Di notice too short',
    explanation: 'Di notice no reach one month for yearly tenancy. E fit no give you enough time to find another place.',
    question: 'Fit we agree longer notice, at least one month, and write am down?',
  },
  'T-NOTICE-UNEQUAL': {
    title: 'Notice for landlord and tenant no equal',
    explanation: 'Di notice wey landlord go give and di one wey tenant go give no near each other at all. One side fit end di tenancy faster pass di other.',
    question: 'Fit both of us give di same notice before we end di tenancy?',
  },
  'T-DEPOSIT-NONREFUNDABLE': {
    title: 'Dem fit no return your deposit',
    explanation: 'Di agreement talk say dem no go return di caution deposit, or say landlord fit use am for anything. Deposit suppose cover damage, and e suppose come back when you comot.',
    question: 'Fit we write say dem go return di deposit when I comot, and remove only di cost of damage wey I cause?',
  },
  'T-DEPOSIT-UNCLEAR': {
    title: 'How dem go return deposit no clear',
    explanation: 'Di agreement mention deposit or caution fee, but e no talk when or how dem go return am. Dis one dey cause wahala when tenancy end.',
    question: 'When and how una go return di deposit, and wetin una fit remove from am?',
  },
  'T-FEES-EXCESSIVE': {
    title: 'Agency, legal or other fees too high',
    explanation: 'Di fees wey dey on top of rent be like say e too high, or e get extra levy. Agency and legal fee dey usually be like 10% of one year rent each, and some states like Lagos get limit.',
    question: 'Wetin each fee be for, how una take calculate am, and fit I get receipt for each one?',
  },
  'T-NO-RECEIPT': {
    title: 'Cash payment or no receipt',
    explanation: 'Di agreement dey ask for cash, or e talk say dem no go give receipt. Without receipt, e go hard to prove say you pay.',
    question: 'Fit I pay by bank transfer, and una go give me signed receipt for every payment?',
  },
  'T-REPAIRS-UNCLEAR': {
    title: 'E no talk who go pay for repairs',
    explanation: 'Di agreement no talk who go pay when something spoil for di house. Repair money dey cause quarrel between landlord and tenant.',
    question: 'Who go pay for repairs, and fit we write am inside di agreement?',
  },
  'T-REPAIRS-STRUCTURAL': {
    title: 'You fit pay for big or old repairs',
    explanation: 'Dis clause make tenant pay for big repairs for di building, or for damage wey dey there before you enter. Dat kind cost fit high well well and e dey cause wahala.',
    question: 'Fit we agree say landlord go pay for big repairs and for anything wey don spoil before I enter?',
  },
  'T-ENTRY-NO-NOTICE': {
    title: 'Landlord fit enter without telling you',
    explanation: 'Di agreement allow landlord or agent enter di house anytime, or without telling you first. Dis one dey cause wahala about privacy and safety.',
    question: 'Fit we agree say you go tell me before you enter, like 24 hours before, unless na emergency?',
  },
  'T-TERMINATION-FORFEIT': {
    title: 'Landlord fit end am early and keep your rent',
    explanation: 'Dis clause allow landlord end di tenancy early without returning di rent wey you don pay for di remaining time. E fit cost you plenty money.',
    question: 'If di tenancy end early, una go return di rent for di months wey remain, and fit we write am down?',
  },
  'T-RIGHTS-WAIVED': {
    title: 'You dey give up your right to go court',
    explanation: 'Dis clause talk say tenant no fit go court or tribunal, or say wetin landlord talk na final. If you give up dis right, you fit no get where to report complaint.',
    question: 'Fit we remove dis clause, so any of us fit take wahala go court or tribunal if e need?',
  },
  'T-RESTRICTIONS-UNUSUAL': {
    title: 'Strange rules about your private life',
    explanation: 'Di agreement dey limit things like visitors, guests, cooking or di time wey you go come house. Dis kind rules pass to take care of di house, and dem dey cause wahala.',
    question: 'Fit we remove or reduce dis rules, and write exactly wetin dem allow and wetin dem no allow?',
  },
  'T-PRIOR-BILLS': {
    title: 'You fit pay di old tenant bills',
    explanation: 'Dis clause make tenant pay bills or debt from before di tenancy, like old light or water bill. Na di person wey use am suppose pay am.',
    question: 'Fit we agree say I go pay only di bills from my own time, and fit we read di meter di day I pack in?',
  },
  'T-SIG-LANDLORD': {
    title: 'Landlord never sign',
    explanation: 'Landlord signature no dey for di agreement. Agreement wey landlord never sign go hard to rely on if wahala come.',
    question: 'Landlord go sign di agreement before I pay?',
  },
  'T-SIG-TENANT': {
    title: 'Tenant never sign',
    explanation: 'Tenant signature no dey for di agreement. When both sides sign, e show say both agree to di same terms.',
    question: 'Fit both of us sign di same copy of di agreement?',
  },
  'T-WITNESS-MISSING': {
    title: 'No witness name or signature',
    explanation: 'Di agreement no get witness name or signature, or one witness space dey empty. Witness dey help confirm say una sign di agreement.',
    question: 'Fit person wey both of us trust witness di signing and write im name?',
  },
  'T-DATE-MISSING': {
    title: 'Agreement no get date',
    explanation: 'Di agreement no show di date wey una make am. Date matter to know when rent and notice start.',
    question: 'Fit we write di date for di agreement when we sign am?',
  },
  'T-UNFAIR-RENT-REVIEW': unfairPcm('rent review clause', 'Fit we change di rent review clause make e fair for both of us?'),
  'T-UNFAIR-DEPOSIT': unfairPcm('deposit clause', 'Fit we change di deposit terms make e fair for both of us?'),
  'T-UNFAIR-REPAIRS': unfairPcm('repairs clause', 'Fit we agree fair way to share who go pay for which repairs?'),
  'T-UNFAIR-NOTICE': unfairPcm('notice clause', 'Fit we agree notice wey fair for both of us?'),
  'T-UNFAIR-ADVANCE': unfairPcm('advance payment terms', 'Fit we agree better amount to pay upfront?'),
  'T-UNFAIR-FEES': unfairPcm('fees clause', 'Wetin each fee be for, and fit we agree fees wey fair?'),
  'T-UNFAIR-PAYMENT': unfairPcm('payment terms', 'Fit we agree payment terms wey protect both of us, with receipt every time?'),
  'T-UNFAIR-ENTRY': unfairPcm('entry clause', 'Fit we agree when and how you fit enter di house?'),
  'T-UNFAIR-TERMINATION': unfairPcm('termination clause', 'Fit we change how una fit end di tenancy make e fair for both of us?'),
  'T-UNFAIR-RENEWAL': unfairPcm('renewal clause', 'Fit we agree renewal terms wey need both of us to agree?'),
  'T-UNFAIR-DISPUTE': unfairPcm('disputes clause', 'Fit we agree fair way to settle wahala?'),
  'T-UNFAIR-RESTRICTIONS': unfairPcm('house rules', 'Fit we remove or reduce dis rules?'),
  'T-UNFAIR-UTILITIES': unfairPcm('bills clause', 'Fit we agree say I go pay only di bills wey I use?'),

  // ---- Sale ----
  'S-SELLER-MISSING': {
    title: 'Seller name no dey',
    explanation: 'Di paper no clearly write di seller name. Without full name, e go hard to check who you dey pay.',
    question: 'Fit dem write di seller full name for di paper?',
  },
  'S-SELLER-CAPACITY': {
    title: 'Seller dey sell for another person, no proof',
    explanation: 'Di seller sign as representative, agent or something like dat, but di paper no mention any document wey show say dem give am power to sell. Dis kind thing dey cause plenty land wahala, especially for family land.',
    question: 'Abeg, fit you show me di paper wey di family or di owner sign wey give you power to sell dis land?',
  },
  'S-BUYER-MISSING': {
    title: 'Buyer name no dey',
    explanation: 'Di paper no clearly write di buyer name. Your name suppose dey any paper wey show say you pay.',
    question: 'Fit dem write my full name for di paper as di buyer?',
  },
  'S-PROPERTY-VAGUE': {
    title: 'Di land no clear',
    explanation: 'Di paper no clearly give di plot size, location or boundary. Boundary wey no clear dey cause wahala with neighbours and other buyers.',
    question: 'Fit we add di plot size, exact location and boundary as dem dey for di survey plan?',
  },
  'S-PRICE-MISSING': {
    title: 'Price no dey or e no match',
    explanation: 'Di paper no clearly show di total price, or di money wey you pay no match di total. Dis one dey cause wahala about wetin remain.',
    question: 'Fit we write di total price and di amount wey I pay so dem go clearly match?',
  },
  'S-PAYMENT-PARTIAL': {
    title: 'Part payment, but balance terms no dey',
    explanation: 'Di paper show say you pay part, but e no talk how or when you go pay di balance. Dis one dey cause wahala about di remaining money.',
    question: 'Fit we write di balance amount and di dates wey I go pay am?',
  },
  'S-PAYMENT-NOT-ITEMISED': {
    title: 'Dem no break down di payment',
    explanation: 'Di paper join di land price and other charges together, or e list charges without amount. Without breakdown, e go hard to know wetin you pay for.',
    question: 'Fit you write di land price and each other charge separate, with di amount for each one?',
  },
  'S-TITLE-NOT-REFERENCED': {
    title: 'No title paper or survey plan',
    explanation: 'Di paper no mention any title document, registration number or survey plan number. Na dis papers go help you check say na di seller get di land.',
    question: 'Which title document and survey plan number cover dis land, and fit I see di original?',
  },
  'S-SURVEY-PLAN-MISSING': {
    title: 'Survey plan no dey',
    explanation: 'Di paper mention title but e no get survey plan number. Survey plan na wetin show exactly where di land dey and how big e be.',
    question: 'Wetin be di survey plan number for dis land, and fit I see di original plan?',
  },
  'S-CONSENT-NOT-MENTIONED': {
    title: "Dem no mention governor's consent",
    explanation: "Dis deed of assignment no mention governor's consent. For many states, transfer need dat consent before government go recognise am.",
    question: "Who go apply for governor's consent for dis transfer, and who go pay for am?",
  },
  'S-SIG-SELLER': {
    title: 'Seller never sign',
    explanation: 'Seller signature no dey for di paper. Payment paper wey seller never sign go hard to rely on later.',
    question: 'Seller go sign dis paper in front of witness?',
  },
  'S-WITNESS-MISSING': {
    title: 'Witness name or signature no dey',
    explanation: 'Di paper no get witness name or signature, or one witness space dey empty. Witness dey help confirm say di sale happen.',
    question: 'Fit witness for each side sign and write dem name for di paper?',
  },
  'S-DATE-MISSING': {
    title: 'Paper no get date',
    explanation: 'Di paper no show di date wey dem make am. Date matter when you dey check payment and who don own di land before.',
    question: 'Fit we write di date for di paper when dem sign am?',
  },
};

/**
 * Fallback explanation: the plain explanation followed by the question (every explanation ends with a question).
 * Pidgin falls back to English for an id without Pidgin copy (the compare-only types).
 */
export function fallbackExplanation(id: string, lang: 'en' | 'pcm' = 'en'): { title: string; explanation: string } {
  const copy = (lang === 'pcm' ? flagCopyPcm[id] : undefined) ?? flagCopy[id];
  if (!copy) {
    return lang === 'pcm'
      ? { title: id, explanation: 'Abeg check dis part of di paper well. Ask: "Fit you explain dis part to me?"' }
      : { title: id, explanation: 'Please check this part of the document carefully. Ask: "Can you explain this part to me?"' };
  }
  const ask = lang === 'pcm' && flagCopyPcm[id] ? 'Ask am' : 'Ask';
  return { title: copy.title, explanation: `${copy.explanation} ${ask}: "${copy.question}"` };
}

/** Whether every id has static copy in the language. */
export const hasStaticCopy = (ids: readonly string[], lang: 'en' | 'pcm'): boolean =>
  ids.every((id) => (lang === 'pcm' ? flagCopyPcm : flagCopy)[id] !== undefined);
