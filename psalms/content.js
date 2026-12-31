// Written content: psalm guide, timeline, library, hymns, New Testament quotations, writers.
// Psalm numbers are the Hebrew/English ones throughout.

// [title, kind]. One line per psalm, 1 to 150.
const PSALMS = `The two ways|Wisdom
The Lord's anointed king|Royal
Morning trust among enemies|Lament
An evening prayer|Trust
Lead me in your righteousness|Lament
Heal me, for my bones are troubled|Penitential
Refuge from false accusation|Lament
What is man?|Creation
The Lord judges the nations|Thanksgiving
Why do you stand far off?|Lament
In the Lord I take refuge|Trust
Pure words in a lying age|Lament
How long, O Lord?|Lament
The fool says there is no God|Wisdom
Who may dwell on the holy hill?|Liturgy
You will not abandon my soul|Trust
Keep me as the apple of your eye|Lament
My rock and my fortress|Royal
The heavens declare his glory|Creation
A prayer for the king before battle|Royal
Thanks for the king's victory|Royal
Why have you forsaken me?|Lament
The Lord is my shepherd|Trust
The King of glory comes in|Liturgy
Teach me your paths|Lament
Vindicate me, O Lord|Lament
The Lord is my light|Trust
The Lord is my strength and shield|Lament
The voice of the Lord in the storm|Praise
Joy comes in the morning|Thanksgiving
Into your hand I commit my spirit|Lament
The blessing of the forgiven|Penitential
Praise the Lord who made and rules all|Praise
Taste and see that the Lord is good|Thanksgiving
Contend with those who contend with me|Lament
The fountain of life|Wisdom
Do not fret over the wicked|Wisdom
My sins have gone over my head|Penitential
The measure of my days|Lament
He drew me up from the pit|Thanksgiving
Betrayed by a close friend|Lament
As the deer longs for streams|Lament
Send out your light and your truth|Lament
Why do you sleep, O Lord?|Lament
A wedding song for the king|Royal
God is our refuge and strength|Song of Zion
God is king over all the earth|Kingship
The city of the great King|Song of Zion
Wealth cannot ransom a life|Wisdom
The sacrifice God asks for|Liturgy
Create in me a clean heart|Penitential
A green olive tree in God's house|Lament
There is none who does good|Wisdom
Save me by your name|Lament
Cast your burden on the Lord|Lament
When I am afraid, I trust in you|Trust
In the shadow of your wings|Lament
A God who judges on earth|Lament
Deliver me from my enemies|Lament
Restore us after defeat|Lament
The rock that is higher than I|Lament
My soul waits for God alone|Trust
My soul thirsts for you|Trust
Hidden arrows|Lament
You crown the year with goodness|Thanksgiving
Come and see what God has done|Thanksgiving
Let all the peoples praise you|Thanksgiving
Let God arise|Praise
Zeal for your house has consumed me|Lament
Make haste to help me|Lament
Do not cast me off in old age|Lament
The reign of the righteous king|Royal
Truly God is good to Israel|Wisdom
The ruined sanctuary|Lament
God puts down one and lifts another|Thanksgiving
The God who breaks the bow|Song of Zion
I remember the deeds of the Lord|Lament
Tell the coming generation|Wisdom
Jerusalem laid in ruins|Lament
Restore us, shepherd of Israel|Lament
Open your mouth wide|Liturgy
God judges among the gods|Liturgy
Do not keep silence, O God|Lament
How lovely is your dwelling place|Song of Zion
Righteousness and peace have kissed|Lament
Unite my heart to fear your name|Lament
Glorious things of the city of God|Song of Zion
The darkest psalm|Lament
Where is your steadfast love of old?|Royal
Lord, our dwelling place in all generations|Lament
The shelter of the Most High|Trust
A song for the Sabbath|Thanksgiving
The Lord reigns, robed in majesty|Kingship
Rise up, judge of the earth|Lament
Come, let us sing to the Lord|Kingship
Sing to the Lord a new song|Kingship
Clouds and thick darkness surround him|Kingship
All the ends of the earth have seen|Kingship
Holy is he|Kingship
Make a joyful noise|Praise
A ruler's promise of integrity|Royal
The prayer of one afflicted|Penitential
Bless the Lord, O my soul|Praise
You renew the face of the earth|Creation
He remembers his covenant for ever|Praise
We have sinned like our fathers|Praise
Let the redeemed of the Lord say so|Thanksgiving
My heart is steadfast|Lament
Against a deceitful accuser|Lament
Sit at my right hand|Royal
Great are the works of the Lord|Praise
The one who fears the Lord|Wisdom
He raises the poor from the dust|Praise
When Israel went out of Egypt|Praise
Not to us, O Lord|Liturgy
I love the Lord, who heard my voice|Thanksgiving
Praise the Lord, all nations|Praise
The stone the builders rejected|Thanksgiving
Your word is a lamp to my feet|Torah
Living among those who hate peace|Lament
My help comes from the Lord|Trust
Let us go to the house of the Lord|Song of Zion
Our eyes look to the Lord|Lament
If the Lord had not been on our side|Thanksgiving
As mountains surround Jerusalem|Trust
Those who sow in tears|Lament
Unless the Lord builds the house|Wisdom
The home that fears the Lord|Wisdom
They have not prevailed against me|Trust
Out of the depths|Penitential
Like a weaned child|Trust
The Lord has chosen Zion|Royal
How good it is when brothers dwell in unity|Wisdom
Bless the Lord by night|Liturgy
Our Lord is above all gods|Praise
His steadfast love endures for ever|Thanksgiving
By the rivers of Babylon|Lament
You perfect what concerns me|Thanksgiving
You have searched me and known me|Trust
Guard me from the violent|Lament
Let my prayer rise like incense|Lament
A prayer from the cave|Lament
My spirit faints within me|Penitential
Who trains my hands for war|Royal
Great is the Lord|Praise
Put not your trust in princes|Praise
He heals the brokenhearted|Praise
Praise him, sun and moon|Creation
Let the faithful sing for joy|Praise
Let everything that has breath praise|Praise`.split("\n").map(l => l.split("|"));

const KINDS = {
  Wisdom: "Teaches how to live before God, often contrasting the righteous and the wicked.",
  Royal: "Centers on the king of David's line. The church has read these psalms of Christ from the beginning.",
  Lament: "Brings trouble to God in plain words, and usually turns toward trust before it ends.",
  Trust: "Rests in God's care, often with danger still in view.",
  Penitential: "One of the seven psalms of repentance grouped together since the early Middle Ages: 6, 32, 38, 51, 102, 130 and 143.",
  Creation: "Praises God for what he made and still upholds.",
  Thanksgiving: "Looks back on a rescue and gives God the credit in public.",
  Liturgy: "Shaped by worship itself: entrances, questions and answers, vows or blessings.",
  Praise: "Calls people, and sometimes everything that breathes, to worship God for who he is.",
  "Song of Zion": "Celebrates Jerusalem as the place where God dwells with his people.",
  Kingship: "Announces that the Lord reigns over the whole earth.",
  Torah: "An acrostic meditation on God's word, eight verses to each Hebrew letter."
};

// How a psalm has been used or remembered, beyond the timeline entries that name it.
const LORE = {
  1: ["In the Latin Psalter it opens Beatus vir. The B became the most richly decorated letter in medieval books."],
  2: ["Read of Christ in Acts 4 and 13 and in Hebrews. It has long been appointed for Christmas and Easter."],
  4: ["A psalm of Compline, the church's prayer before sleep, alongside Psalms 91 and 134."],
  5: ["Its third verse made it an early choice for morning prayer."],
  8: ["Hebrews 2 reads “thou hast put all things under his feet” of Jesus."],
  16: ["The text of the first Christian sermon: Peter preaches the resurrection from it at Pentecost, and Paul does the same at Antioch in Pisidia."],
  19: ["Paul quotes it in Romans 10 for the gospel going out to all the earth, and it became a psalm for feasts of apostles."],
  22: ["The psalm of the cross. All four Gospels echo it, and it is read on Good Friday in many churches."],
  23: ["Early Christians heard baptism, anointing and the Lord's table in its still waters, oil and cup."],
  24: ["Sung for the Ascension and for Advent: the gates lift up their heads for the King of glory."],
  27: ["Its opening words, Dominus illuminatio mea, are the motto of the University of Oxford."],
  29: ["Its sevenfold “voice of the Lord” tied it to Pentecost and to the baptism of Jesus."],
  31: ["Verse 5 is among the last words of Jesus in Luke. The church prays it every night at Compline."],
  34: ["“O taste and see” made it a communion psalm from at least the fourth century. Cyril of Jerusalem mentions the chant."],
  42: ["Sung by candidates on their way to baptism. That is why deer drinking appear in early Christian baptistery art."],
  45: ["Hebrews 1 applies its address to the king to the Son of God. Christian writers read it as the marriage of Christ and the church."],
  47: ["“God is gone up with a shout” made it a psalm for the Ascension."],
  51: ["Called the Miserere from its first Latin word. It is the chief psalm of confession in East and West, and is read on Ash Wednesday."],
  63: ["The morning psalm of the early church, named as such in the Apostolic Constitutions and by John Chrysostom."],
  67: ["The Book of Common Prayer offers it as an alternative to the Nunc dimittis at evening prayer."],
  72: ["Linked with Epiphany because of the kings who bring gifts to the king's son."],
  88: ["The one psalm that ends without a turn to hope. It has long been read on Good Friday and Holy Saturday."],
  90: ["The only psalm titled as a prayer of Moses. It is read at Christian burials."],
  91: ["The psalm the tempter quotes to Jesus. It became a standing prayer for protection at night."],
  95: ["Known as the Venite. The Rule of Benedict opens each day's prayer with it, and Anglican Morning Prayer still does."],
  98: ["Known as the Cantate Domino, and appointed for Christmas Day."],
  100: ["Known as the Jubilate Deo. It stands in Anglican Morning Prayer as an alternative to the Benedictus."],
  104: ["The opening psalm of vespers in the Orthodox Church."],
  110: ["The Old Testament chapter the New Testament draws on most. Its first verse stands behind the creed's “seated at the right hand of the Father.”"],
  113: ["Psalms 113 to 118 are the Egyptian Hallel, sung at Passover."],
  116: ["The cup of salvation made it a psalm for the Lord's Supper."],
  117: ["The shortest psalm. Paul quotes it in Romans 15 for the nations coming to faith."],
  118: ["The last song of the Passover Hallel, and the source of “Hosanna.” It is the church's great Easter psalm."],
  119: ["The longest psalm. Benedict spread it across the daytime hours, so many monks prayed it through each week."],
  120: ["Psalms 120 to 134 are the Songs of Ascents, traditionally the songs of pilgrims going up to Jerusalem."],
  121: ["A traveler's psalm, often read at partings and at funerals."],
  130: ["Known as the De profundis, and used in prayers for the dying and at burials."],
  133: ["Augustine heard in this psalm the call that created the monasteries: brothers dwelling together in unity."],
  134: ["The last Song of Ascents, and a psalm of Compline."],
  137: ["Augustine built his picture of two cities, Babylon and Jerusalem, partly on this psalm."],
  141: ["The evening psalm of the early church, sung as the lamps were lit."],
  148: ["Psalms 148 to 150, the Laudate psalms, gave the morning service of Lauds its name."],
  150: ["The closing doxology of the Psalter."]
};

// psalm, verse, New Testament place, what it does there
const NT = [
[2,1,"Acts 4:25-26","The Jerusalem church prays it after Peter and John are released."],
[2,7,"Acts 13:33","Paul preaches the resurrection from it."],[2,7,"Hebrews 1:5","The Son is greater than the angels."],[2,9,"Revelation 19:15","The rider rules with a rod of iron."],
[4,4,"Ephesians 4:26","“Be ye angry, and sin not.”"],[5,9,"Romans 3:13","Part of Paul's chain on human sin."],[8,2,"Matthew 21:16","Jesus answers those who object to the children's praise."],
[8,4,"Hebrews 2:6-8","Jesus, made lower than the angels for a little while."],[8,6,"1 Corinthians 15:27","All things put under Christ's feet."],[14,1,"Romans 3:10-12","“There is none righteous, no, not one.”"],
[16,8,"Acts 2:25-28","Peter's Pentecost sermon."],[16,10,"Acts 13:35","Paul on the Holy One who did not see corruption."],[18,49,"Romans 15:9","The nations glorify God for his mercy."],
[19,4,"Romans 10:18","Their sound went into all the earth."],[22,1,"Matthew 27:46","Jesus cries it from the cross."],[22,8,"Matthew 27:43","The mockers' words."],[22,18,"John 19:24","The soldiers cast lots for his clothing."],[22,22,"Hebrews 2:12","Jesus is not ashamed to call them brothers."],
[24,1,"1 Corinthians 10:26","The earth is the Lord's: food sold in the market."],[31,5,"Luke 23:46","Jesus' last words in Luke."],[32,1,"Romans 4:7-8","Forgiveness counted apart from works."],[34,12,"1 Peter 3:10-12","Refrain the tongue from evil."],[34,20,"John 19:36","Not a bone of him was broken."],
[35,19,"John 15:25","“They hated me without a cause.”"],[36,1,"Romans 3:18","No fear of God before their eyes."],[37,11,"Matthew 5:5","“The meek shall inherit the earth.”"],[40,6,"Hebrews 10:5-7","Christ comes to do the Father's will."],[41,9,"John 13:18","The betrayal by Judas."],
[44,22,"Romans 8:36","“For thy sake we are killed all the day long.”"],[45,6,"Hebrews 1:8-9","“Thy throne, O God, is for ever and ever.”"],[51,4,"Romans 3:4","God is justified in his sayings."],[62,12,"Romans 2:6","God repays each person's deeds."],[68,18,"Ephesians 4:8","Christ ascends and gives gifts."],
[69,9,"John 2:17","Jesus clears the temple."],[69,21,"John 19:28-29","The vinegar at the cross."],[69,25,"Acts 1:20","The place of Judas."],[78,2,"Matthew 13:35","Why Jesus taught in parables."],[78,24,"John 6:31","Bread from heaven."],[82,6,"John 10:34","“I said, Ye are gods.”"],
[89,20,"Acts 13:22","David, a man after God's own heart."],[90,4,"2 Peter 3:8","A thousand years as one day."],[91,11,"Matthew 4:6","The devil quotes it in the wilderness."],[94,11,"1 Corinthians 3:20","The thoughts of the wise are vain."],[95,7,"Hebrews 3:7-11","“To day if ye will hear his voice.”"],[97,7,"Hebrews 1:6","Let all the angels worship him."],
[102,25,"Hebrews 1:10-12","The Son laid the foundation of the earth."],[104,4,"Hebrews 1:7","His angels spirits, his ministers a flame."],[109,8,"Acts 1:20","Another takes Judas's office."],[110,1,"Matthew 22:44","Whose son is the Christ?"],[110,1,"Acts 2:34-35","The risen Jesus is Lord."],[110,1,"Hebrews 1:13","No angel was told to sit there."],[110,4,"Hebrews 5:6","A priest after the order of Melchizedek."],
[112,9,"2 Corinthians 9:9","Paul on generous giving."],[116,10,"2 Corinthians 4:13","“I believed, and therefore have I spoken.”"],[117,1,"Romans 15:11","Praise the Lord, all you Gentiles."],[118,6,"Hebrews 13:6","“The Lord is my helper.”"],[118,22,"Matthew 21:42","The rejected stone."],[118,22,"1 Peter 2:7","The rejected stone becomes the cornerstone."],[118,26,"Matthew 21:9","The crowd on Palm Sunday."],[132,11,"Acts 2:30","One of David's descendants on his throne."],[140,3,"Romans 3:13","The poison of asps under their lips."],[146,6,"Acts 4:24","The God who made heaven and earth."]];

// psalm, first line, title or tune, author, year
const SUNG = [
[1,"The man that doth in counsel sin not go","Psalm 1","The Bay Psalm Book gives a rival version",1640],
[8,"How excellent in all the earth","Psalm 8, metrical","Scottish Psalter",1650],[16,"Preserve my soul, O Lord","Psalm 16 settings","Various psalters",null],
[19,"The spacious firmament on high","The spacious firmament","Joseph Addison",1712],[19,"The heavens are telling the glory of God","The Creation, chorus","Joseph Haydn",1798],
[23,"The Lord's my shepherd, I'll not want","Often sung to Crimond","Scottish Psalter",1650],[23,"The King of love my Shepherd is","St Columba or Dominus regit me","Henry Williams Baker",1868],[23,"My Shepherd will supply my need","Resignation","Isaac Watts",1719],
[24,"Lift up your heads, ye mighty gates","Macht hoch die Tür","Georg Weissel, tr. Catherine Winkworth",1855],[27,"The Lord is my light","Song setting","Frances Allitsen",1897],
[34,"Through all the changing scenes of life","Wiltshire","Tate and Brady",1696],[42,"As pants the hart for cooling streams","Martyrdom","Tate and Brady",1696],[42,"As the deer panteth for the water","As the Deer","Martin Nystrom",1984],
[46,"A mighty fortress is our God","Ein feste Burg","Martin Luther, tr. Frederic Hedge",1529],[46,"God is our refuge and our strength","Stroudwater","Scottish Psalter",1650],
[51,"Miserere mei, Deus","Miserere","Gregorio Allegri",1638],[51,"God, be merciful to me","Redhead","The Psalter",1912],[63,"O God, thou art my God alone","Wainwright","James Montgomery",1822],
[67,"May God bestow on us his grace","Es woll uns Gott genädig sein","Martin Luther",1524],[68,"Que Dieu se montre seulement","Genevan 68, the Huguenot battle psalm","Théodore de Bèze",1562],
[72,"Jesus shall reign where'er the sun","Duke Street","Isaac Watts",1719],[72,"Hail to the Lord's Anointed","Crüger","James Montgomery",1821],
[84,"How lovely is thy dwelling place","A German Requiem, fourth movement","Johannes Brahms",1868],[87,"Glorious things of thee are spoken","Austrian Hymn","John Newton",1779],
[90,"Our God, our help in ages past","St Anne","Isaac Watts",1719],[91,"On eagle's wings","On Eagle's Wings","Michael Joncas",1979],[95,"Come, let us sing unto the Lord","Venite, in Anglican chant","Book of Common Prayer",1549],
[98,"Joy to the world! the Lord is come","Antioch","Isaac Watts",1719],[100,"All people that on earth do dwell","Old Hundredth","William Kethe",1561],[100,"Before Jehovah's awful throne","Old Hundredth","Isaac Watts and John Wesley",1737],
[103,"Praise, my soul, the King of heaven","Lauda anima","Henry Francis Lyte",1834],[103,"Praise to the Lord, the Almighty","Lobe den Herren","Joachim Neander",1680],[104,"O worship the King, all glorious above","Hanover or Lyons","Robert Grant",1833],
[117,"From all that dwell below the skies","Duke Street or Old Hundredth","Isaac Watts",1719],[118,"This is the day the Lord hath made","Nun danket all","Isaac Watts",1719],
[121,"I to the hills will lift mine eyes","Dundee or French","Scottish Psalter",1650],[121,"Lift thine eyes","Elijah","Felix Mendelssohn",1846],[122,"I was glad when they said unto me","I was glad","Hubert Parry",1902],[124,"Now Israel may say, and that truly","Old 124th","Scottish Psalter",1650],
[126,"When Zion's bondage God turned back","Psalm 126, metrical","Scottish Psalter",1650],[130,"From deepest woe I cry to thee","Aus tiefer Not","Martin Luther",1524],[130,"Aus der Tiefen","Cantata BWV 131","Johann Sebastian Bach",1707],
[136,"Let us with a gladsome mind","Monkland","John Milton",1623],[137,"By the waters of Babylon","Super flumina Babylonis","Giovanni Pierluigi da Palestrina",1581],[146,"I'll praise my Maker while I've breath","Old 113th","Isaac Watts",1719],
[148,"Praise the Lord! ye heavens, adore him","Austrian Hymn","Foundling Hospital collection",1796],[150,"Hallelujah! Praise ye the Lord","Symphony of Psalms, third movement","Igor Stravinsky",1930]].filter(s => s[0] !== 16 && s[0] !== 1);

const ERAS = [
["origins","Israel and the first church","Before 100"],["fathers","The church fathers","100 to 600"],["middle","The Middle Ages","600 to 1500"],
["reform","The Reformation","1500 to 1700"],["revival","Revival and the great commentaries","1700 to 1900"],["modern","The modern church","1900 to today"]];

// era, date, theme, title, text, psalms
const EVENTS = [
["origins","c. 1000 BC","Worship","David organizes song in Israel","Chronicles describes David appointing Asaph, Heman and Jeduthun to lead worship before the ark and in the tabernacle. Seventy-three psalms carry his name in their headings.",[18,96,105]],
["origins","586 to 400 BC","Worship","The psalms gathered into five books","Israel's songs were collected over centuries. Each of the first four books closes with a doxology, and Psalm 150 closes the whole. Psalm 137 remembers the exile itself.",[41,72,89,106,137]],
["origins","3rd to 1st century BC","Translation","The Greek Psalter","Jewish translators put the Psalms into Greek as part of the Septuagint. This was the Psalter of most New Testament writers, and its numbering still differs from the Hebrew by one for most psalms.",[9,10,16,40]],
["origins","c. AD 30","Worship","Jesus sings and prays the psalms","At the last supper Jesus and his disciples sang a hymn before going out, very likely the end of the Hallel. On the cross he cried the first line of Psalm 22 and died with words from Psalm 31.",[22,31,113,118]],
["origins","c. AD 30","Preaching","Peter preaches the Psalms at Pentecost","The first Christian sermon argues from Psalms 16 and 110 that Jesus is risen and reigns. The New Testament quotes the Psalms more than almost any other Old Testament book.",[16,110,132]],
["origins","c. AD 60","Worship","“Psalms and hymns and spiritual songs”","Paul tells the churches at Ephesus and Colossae to teach one another by singing. James says that anyone who is cheerful should sing psalms.",[]],
["origins","c. AD 96","Preaching","Clement of Rome quotes the psalms to Corinth","One of the earliest Christian letters outside the New Testament reproduces much of Psalm 51 as a pattern of humility for a divided church.",[34,51]],
["fathers","c. 155","Commentary","Justin Martyr reads Psalm 22 with Trypho","In his dialogue with a Jewish teacher, Justin goes through Psalm 22 almost verse by verse as a description of the crucifixion.",[22,24,45,110]],
["fathers","c. 200","Worship","Tertullian describes psalms in church and home","He mentions psalms sung in the Sunday gathering at Carthage, and a Christian husband and wife singing them to one another.",[]],
["fathers","c. 240","Commentary","Origen's scholarship on the Psalms","Origen set Hebrew and Greek versions side by side in his Hexapla, and preached and wrote widely on the Psalms. Much was lost until a surprise find in 2012.",[37,38,39]],
["fathers","c. 330","Commentary","Eusebius writes a full commentary","The historian of the early church also produced one of the first large surviving commentaries on the Psalms, attentive to history and to their order.",[]],
["fathers","c. 360s","Commentary","Athanasius writes to Marcellinus","His letter says that the Psalms gather up the whole Bible and act as a mirror: the reader finds the movements of their own soul there, with words to pray. He then lists which psalm suits which need.",[1,51,91]],
["fathers","c. 365","Commentary","Hilary brings Greek interpretation to the West","Hilary of Poitiers wrote homilies on the Psalms after his exile in the East. They are the earliest substantial Latin commentary on the Psalter to survive.",[1,2]],
["fathers","c. 370","Preaching","Basil praises the Psalter","Basil of Caesarea's homily on Psalm 1 calls a psalm the calm of the soul and explains that God joined melody to doctrine so that we would learn by delight.",[1]],
["fathers","386","Song","Psalm singing during the siege at Milan","When the empress Justina demanded a church for the Arians, Ambrose's congregation occupied it and sang hymns and psalms “after the use of the East.” Augustine says the custom spread from there.",[]],
["fathers","386","Lives","Augustine reads Psalm 4 after his conversion","In the Confessions he tells how he cried out over Psalm 4 while waiting for baptism, and wished that his old Manichaean friends could hear him.",[4]],
["fathers","384 to 392","Translation","Jerome's Latin psalters","Jerome revised the Latin Psalms from the Greek and then translated them afresh from the Hebrew. The Gallican version, based on Origen's Greek text, became the Psalter of the Vulgate.",[]],
["fathers","c. 392 to 418","Commentary","Augustine expounds every psalm","His Expositions, most of them preached, are his longest work. The key is the “whole Christ”: in the Psalms, Christ the head speaks with and for his body, the church.",[3,30,61,122]],
["fathers","c. 400","Preaching","John Chrysostom preaches through the Psalms","His homilies on some sixty psalms explain the text plainly and press it on ordinary hearers in Antioch and Constantinople.",[4,45,110]],
["fathers","c. 425","Prayer","Cassian teaches one verse as constant prayer","In his tenth Conference, John Cassian passes on the desert monks' practice of repeating “Make haste, O God, to deliver me” in every circumstance. Daily prayer in the West still opens with it.",[70]],
["fathers","430","Lives","Augustine dies praying the penitential psalms","His friend Possidius records that he had David's few psalms of repentance copied and hung on the wall by his bed, and read them with tears.",[32,51]],
["fathers","c. 440s","Commentary","Theodoret writes a balanced commentary","Theodoret of Cyrus says that he wanted to avoid both allegory without limit and history without Christ.",[2,22,72]],
["fathers","c. 530","Prayer","Benedict orders the whole Psalter every week","The Rule of Saint Benedict divides all 150 psalms over the week's services. It calls monks who do less lazy, since the fathers prayed them all in a day.",[95,119,134]],
["fathers","c. 550","Commentary","Cassiodorus writes the Middle Ages' handbook","His Explanation of the Psalms draws on Augustine and treats the Psalter as a school of grammar, rhetoric and theology. It clearly names the seven penitential psalms.",[6,32,38,51,102,130,143]],
["middle","597","Lives","Columba's last lines","Adomnán says that Columba spent his final day on Iona copying a psalter, and stopped at “they that seek the Lord shall not want any good thing.” The Cathach, a very early Irish psalter, is traditionally linked with him.",[34]],
["middle","8th to 9th century","Translation","The Vespasian Psalter and its English gloss","This Latin psalter was made in Kent in the 8th century. An Old English translation written between its lines in the 9th is among the oldest surviving English versions of any part of the Bible.",[27]],
["middle","c. 820 to 835","Art","The Utrecht Psalter","Made near Reims, it illustrates every psalm in lively pen drawings that act out the poetry phrase by phrase. It was copied at Canterbury three times.",[]],
["middle","c. 850","Art","The Chludov Psalter","This Byzantine psalter was painted soon after icons were restored. Its margins set the crucifixion beside Psalm 69 and compare iconoclasts to the soldiers at the cross.",[69]],
["middle","c. 890","Translation","King Alfred's prose psalms","The first fifty psalms were turned into Old English prose, a work long credited to Alfred the Great, with introductions relating each to David, to the reader and to Christ.",[1,50]],
["middle","c. 1000","Translation","Notker's German Psalter","Notker of St Gall translated and explained the Psalms in Old High German for his students, one of the earliest complete German psalters.",[]],
["middle","c. 1120 to 1145","Art","The St Albans Psalter","A lavish English psalter with more than 200 decorated initials. It is associated with the recluse Christina of Markyate.",[1]],
["middle","c. 1140","Commentary","Peter Lombard's great gloss","He gathered the fathers' comments on the Psalms into one continuous gloss, which became a standard textbook in the medieval schools.",[]],
["middle","1226","Lives","Francis of Assisi dies singing a psalm","His first biographer, Thomas of Celano, says that he broke into “I cried unto the Lord with my voice” as death came near.",[142]],
["middle","c. 1273","Commentary","Thomas Aquinas lectures on the Psalms","His last Bible lectures, at Naples, reached only the first third of the Psalter. He says that the Psalms contain the whole of theology in the form of praise.",[1,22,51]],
["middle","c. 1340","Translation","Richard Rolle's English Psalter","The Yorkshire hermit gave a Latin text, a literal English translation and a devotional comment for each verse. It circulated widely for two centuries.",[]],
["middle","c. 1382 to 1395","Translation","The Wycliffite Psalms","The first complete English Bible included the Psalms, translated from the Latin. You can read the later version in this app.",[23]],
["middle","1457","Print","The Mainz Psalter","Printed by Johann Fust and Peter Schöffer, it was the first printed book to carry a date and its printers' names, with initials in two colors.",[1]],
["middle","1498","Lives","Savonarola writes on Psalms 51 and 31 in prison","He composed these meditations between torture and execution in Florence. They were reprinted across Europe, and Luther published them with a preface.",[31,51]],
["reform","1509","Commentary","Lefèvre d'Étaples prints a fivefold Psalter","His Quincuplex Psalterium set five Latin versions side by side and argued that Christ is the literal sense. The young Luther filled his own copy with notes.",[]],
["reform","1513 to 1521","Commentary","Luther's lectures on the Psalms","The Psalms were the first book Luther taught at Wittenberg, and he began them again in 1519. He later called the Psalter “a little Bible.”",[1,22,31,72]],
["reform","1523 to 1524","Song","Luther turns psalms into German hymns","He asked friends to write psalms for the people to sing, and offered his own version of Psalm 130 as an example. It was sung at his funeral procession in Halle.",[12,67,130]],
["reform","c. 1529","Song","“A mighty fortress is our God”","Luther's free treatment of Psalm 46 became the anthem of the Reformation.",[46]],
["reform","1530","Commentary","Luther calls Psalm 118 his own","Stuck in Coburg castle during the Diet of Augsburg, he expounded the psalm he said had helped him when no emperor or king could. He had verse 17 written on the wall.",[118]],
["reform","1535 to 1549","Translation","Coverdale's Psalms enter English worship","Miles Coverdale's translation, revised for the Great Bible, became the Psalter of the Book of Common Prayer. The prayer book spreads the 150 psalms over a month.",[23,95]],
["reform","1539 to 1562","Song","The Genevan Psalter","Calvin began a French psalter at Strasbourg with verse by Clément Marot. Théodore de Bèze completed it, and Louis Bourgeois wrote or shaped many of its melodies.",[68,100,134]],
["reform","1557","Commentary","Calvin's commentary on the Psalms","He calls the Psalms “an anatomy of all the parts of the soul,” because no human feeling is missing from them. The preface holds his rare account of his own conversion.",[1,22,51]],
["reform","1561 to 1562","Song","“All people that on earth do dwell”","William Kethe's Psalm 100 was written among the English exiles in Geneva. The complete English metrical psalter of Sternhold and Hopkins followed in 1562 and stayed in use for well over a century.",[100]],
["reform","1587","Lives","Huguenots sing before the battle of Coutras","Protestant troops knelt and sang from Psalm 118, “This is the day which the Lord hath made.” Psalm 68 was so often sung in war that it became known as their battle psalm.",[68,118]],
["reform","1620","Song","The Pilgrims' Psalter","The Plymouth settlers brought Henry Ainsworth's Book of Psalms, published at Amsterdam in 1612.",[100]],
["reform","1640","Print","The Bay Psalm Book","The first book printed in British North America was a psalter, translated by ministers in Massachusetts who preferred faithfulness to “poetry.” Eleven copies are known.",[23]],
["reform","1650","Song","The Scottish Metrical Psalter","The Church of Scotland approved a new version after long revision. Its Psalm 23, “The Lord's my shepherd, I'll not want,” is still sung around the world.",[23,100,121,124]],
["reform","1650","Lives","Cromwell's army sings Psalm 117 at Dunbar","After the rout of the Scottish army, Cromwell halted the pursuit long enough to sing the shortest psalm.",[68,117]],
["reform","1685","Lives","Margaret Wilson sings Psalm 25","The young Covenanter was tied to a stake in the tide at Wigtown. Later Scottish accounts say that she sang from Psalm 25 as the water rose.",[25]],
["reform","1696","Song","Tate and Brady's New Version","A smoother metrical psalter for the Church of England, and the source of “Through all the changing scenes of life.”",[34,42]],
["revival","c. 1710","Commentary","Matthew Henry reaches the Psalms","His Exposition of the Old and New Testament treats the Psalms warmly and practically, and it has never gone out of print.",[23,119]],
["revival","1719","Song","Isaac Watts makes David sing like a Christian","The Psalms of David Imitated recast the Psalms in New Testament language. “Joy to the world” and “Our God, our help in ages past” both come from it.",[72,90,98]],
["revival","1738","Lives","Psalm 130 on the day John Wesley's heart was warmed","On the afternoon of May 24 he heard “Out of the deep” sung at St Paul's Cathedral. That evening at Aldersgate Street he felt his heart “strangely warmed.”",[130]],
["revival","1742","Song","Handel's Messiah","Its libretto builds much of the story of Christ from the Psalms: rejection, resurrection, ascension and the raging of the nations.",[2,16,22,24,68,69]],
["revival","1776","Commentary","George Horne's Christian Psalter","The future bishop's commentary reads the Psalms of Christ and the church for devotional use. It was a favorite for generations.",[]],
["revival","1834","Song","Henry Francis Lyte's Spirit of the Psalms","Written for his fishing parish at Brixham, it includes “Praise, my soul, the King of heaven.”",[103]],
["revival","1840","Lives","David Livingstone leaves home","On the morning that he left Blantyre for Africa, he read Psalms 121 and 135 with his family.",[121,135]],
["revival","1859 to 1860","Commentary","Delitzsch's commentary","Franz Delitzsch joined deep knowledge of Hebrew and Jewish sources to Lutheran faith. It was the standard evangelical work on the text for a century.",[110]],
["revival","1860 to 1874","Commentary","Neale and Littledale gather the medieval readers","Their four volumes collect comment and liturgical use from early and medieval writers, verse by verse.",[]],
["revival","1869 to 1885","Commentary","Spurgeon's Treasury of David","It appeared over about twenty years, first in The Sword and the Trowel. Each psalm has his own exposition, a harvest of quotations from other writers, and hints to preachers.",[23,119]],
["modern","1903","Lives","The Psalms in Human Life","Rowland Prothero traced what the Psalms have meant to saints, rulers, soldiers, martyrs and ordinary people. It is still the best single book on this subject.",[]],
["modern","1920s","Commentary","Gunkel and Mowinckel ask how psalms were used","Hermann Gunkel sorted the psalms by type, and Sigmund Mowinckel tied them to temple worship. Categories such as lament and thanksgiving come from this work.",[13,30,93]],
["modern","1940","Prayer","Bonhoeffer's Prayerbook of the Bible","His short book says that we learn to pray the Psalms because Christ prays them with us. After it, the Nazi authorities barred him from publishing.",[22,119]],
["modern","1953","Song","Joseph Gelineau's psalmody","The French Jesuit set the Psalms to simple tones that follow the Hebrew stresses, with refrains for the congregation. Many churches sing psalms this way today.",[23]],
["modern","1956","Manuscripts","The Great Psalms Scroll is found near Qumran","Cave 11 yielded a psalms scroll from the first century AD. Its order differs from ours, and it includes a Hebrew form of the extra “Psalm 151.”",[119,145]],
["modern","1958","Commentary","C. S. Lewis's Reflections on the Psalms","Lewis writes as one layman to another about the hard parts, the curses and the judgments, and about delight in God.",[19,45,109]],
["modern","1971","Prayer","The four-week Psalter","After the Second Vatican Council, the Roman Catholic Liturgy of the Hours spread the Psalms over four weeks instead of one.",[95]],
["modern","1970s and 1980s","Song","Scripture choruses","The Jesus movement and the worship music that followed brought psalm texts back into popular song. “As the Deer” appeared in 1984.",[42]],
["modern","1985","Commentary","The Psalter read as a book","Gerald Wilson's The Editing of the Hebrew Psalter turned attention to the order of the psalms and the story told by their arrangement.",[1,2,72,89]],
["modern","2012","Manuscripts","Origen's lost homilies turn up in Munich","Cataloguing Greek manuscripts at the Bavarian State Library, Marina Molin Pradel recognized 29 homilies on the Psalms as Origen's. Only a few had been known, in Latin.",[37,38,77]]
];

// id, title, author, date, era, kind, note, [[label,url]...]. No link given: the app offers catalog searches.
const G = n => ["Project Gutenberg", "https://www.gutenberg.org/ebooks/" + n], K = (p, l) => [l || "CCEL", "https://ccel.org/ccel/" + p];
const BOOKS = [
["marcellinus","Letter to Marcellinus","Athanasius of Alexandria","c. 360s","fathers","Guide","Start here. A short letter on why the Psalms fit every condition of the soul, with a list of which psalm to pray when.",[["PDF translation","https://www.trinityorthodox.ca/documents/Athanasius-ToMarcellinus.pdf"]]],
["hilary","Homilies on the Psalms","Hilary of Poitiers","c. 365","fathers","Commentary","The first substantial Latin work on the Psalter. The Nicene and Post-Nicene Fathers series translates three of the homilies."],
["basil","Exegetic Homilies on the Psalms","Basil of Caesarea","c. 370","fathers","Sermons","Thirteen homilies, including the famous praise of psalm singing on Psalm 1."],
["nyssa","On the Inscriptions of the Psalms","Gregory of Nyssa","c. 376 to 378","fathers","Commentary","Reads the five books as five steps of ascent toward blessedness."],
["ambrose119","Exposition of Psalm 118 (119)","Ambrose of Milan","c. 387","fathers","Commentary","Twenty-two sermons, one for each letter of the great psalm of God's word."],
["jerome","Homilies on the Psalms","Jerome","c. 400","fathers","Sermons","Preached to the monks at Bethlehem, short and direct."],
["enarrationes","Expositions on the Book of Psalms","Augustine of Hippo","c. 392 to 418","fathers","Commentary","The most influential Christian work on the Psalms. The online edition is the 19th-century translation, abridged in places.",[K("schaff/npnf108.html"),["Sacred Texts","https://sacred-texts.com/chr/ecf/108/index.htm"]]],
["chrysostom","Commentary on the Psalms","John Chrysostom","c. 400","fathers","Sermons","Plain exposition and strong application on about sixty psalms. The modern English version is by Robert Charles Hill."],
["mopsuestia","Commentary on Psalms 1 to 81","Theodore of Mopsuestia","c. 370s","fathers","Commentary","The strictest historical reading in the early church. Few psalms are taken directly of Christ."],
["theodoret","Commentary on the Psalms","Theodoret of Cyrus","c. 440s","fathers","Commentary","Clear and brief on every psalm. A good first patristic commentary to read right through."],
["conferences","Conferences, Book 10: On Prayer","John Cassian","c. 425","fathers","Prayer","The desert teaching on unceasing prayer with Psalm 70:1."],
["benedict","The Rule of Saint Benedict","Benedict of Nursia","c. 530","fathers","Prayer","Chapters 8 to 20 set out how the Psalter is prayed through each week."],
["cassiodorus","Explanation of the Psalms","Cassiodorus","c. 550","fathers","Commentary","The Middle Ages' standard guide. The English translation by P. G. Walsh fills three volumes."],
["lombard","Great Gloss on the Psalms","Peter Lombard","c. 1140","middle","Commentary","Magna glosatura. The school text for generations of theologians, in Latin."],
["bernard91","Sermons on Psalm 91","Bernard of Clairvaux","1139","middle","Sermons","Seventeen Lenten sermons on “He that dwelleth in the secret place of the Most High.”"],
["aquinas","Commentary on the Psalms","Thomas Aquinas","c. 1273","middle","Commentary","Unfinished lectures on roughly the first third of the Psalter."],
["rolle","The Psalter in English","Richard Rolle","c. 1340","middle","Translation","Middle English translation with a devotional comment on each verse."],
["utrecht","The Utrecht Psalter","Made near Reims","c. 820 to 835","middle","Manuscript","Pen drawings for every psalm. Kept at Utrecht University Library, which has put it online."],
["luttrell","The Luttrell Psalter","Made in Lincolnshire","c. 1325 to 1340","middle","Manuscript","Famous for its margins full of farm work, feasts and strange creatures. Kept at the British Library."],
["stalbans","The St Albans Psalter","St Albans Abbey","c. 1120 to 1145","middle","Manuscript","One of the great works of English Romanesque painting, kept at Hildesheim."],
["savonarola","Meditations on Psalms 51 and 31","Girolamo Savonarola","1498","middle","Prayer","Written in prison in the weeks before his death."],
["luther-op","Select works on the Psalms","Martin Luther","1519 to 1532","reform","Commentary","His lectures on Psalms 1 to 22, and later expositions such as those on Psalms 51 and 118."],
["luther-pref","Preface to the Psalter","Martin Luther","1528, 1545","reform","Guide","A few pages that call the Psalter “a little Bible,” in which you see into the hearts of all the saints."],
["calvin","Commentary on the Book of Psalms","John Calvin","1557","reform","Commentary","Five volumes in English. Pastoral, exact and personal: read the preface first.",[K("calvin/calcom08.html","Volume 1"),K("calvin/calcom09.html","Volume 2"),K("calvin/calcom10.html","Volume 3"),K("calvin/calcom11.html","Volume 4"),K("calvin/calcom12.html","Volume 5")]],
["genevan","The Genevan Psalter","Marot, Bèze and Bourgeois","1562","reform","Song","All 150 psalms in French verse with about 125 tunes, soon translated into many languages."],
["sternhold","The Whole Booke of Psalmes","Sternhold and Hopkins","1562","reform","Song","The psalter of English parishes for generations, and of the first Elizabethan congregations."],
["coverdale","The Psalter of the Book of Common Prayer","Miles Coverdale","1539, 1549","reform","Translation","Made to be spoken and sung aloud. It is still used in Anglican churches."],
["baypsalm","The Bay Psalm Book","Ministers of Massachusetts Bay","1640","reform","Song","The Whole Booke of Psalmes Faithfully Translated into English Metre."],
["scottish","The Psalms of David in Metre","Church of Scotland","1650","reform","Song","The Scottish Psalter, sung without a break since 1650.",[["Bible.com","https://www.bible.com/versions/1365"],["Introduction and audio","https://thewestminsterstandard.org/1650-scottish-metrical-psalter/"]]],
["dickson","A Brief Explication of the Psalms","David Dickson","1653 to 1655","reform","Commentary","Compact Scottish exposition with doctrines drawn from each verse. Spurgeon loved it."],
["sibbes","The Soul's Conflict with Itself","Richard Sibbes","1635","reform","Sermons","A Puritan classic on Psalm 42: “Why art thou cast down, O my soul?”"],
["manton","Sermons on Psalm 119","Thomas Manton","1681","reform","Sermons","One hundred and ninety sermons on the longest psalm."],
["owen130","A Practical Exposition upon Psalm 130","John Owen","1668","reform","Commentary","A searching book on forgiveness, mostly drawn from verse 4."],
["henry","Exposition of the Old and New Testament: Psalms","Matthew Henry","c. 1710","revival","Commentary","Warm, practical and memorable. Easy to read a psalm at a time."],
["watts","The Psalms of David Imitated","Isaac Watts","1719","revival","Song","The turning point from psalm singing to English hymns.",[G(13166),K("watts/psalmshymns.toc.html")]],
["horne","A Commentary on the Book of Psalms","George Horne","1776","revival","Commentary","Reads every psalm devotionally in the light of Christ."],
["lyte","The Spirit of the Psalms","Henry Francis Lyte","1834","revival","Song","Free hymn versions, including “Praise, my soul, the King of heaven.”"],
["bonar","Christ and His Church in the Book of Psalms","Andrew Bonar","1859","revival","Commentary","Short notes on each psalm by the Scottish pastor and friend of McCheyne."],
["bridges","Exposition of Psalm 119","Charles Bridges","1827","revival","Commentary","A devotional reading of each verse, often reprinted."],
["delitzsch","Biblical Commentary on the Psalms","Franz Delitzsch","1859 to 1860","revival","Commentary","Detailed work on the Hebrew text, with a long introduction."],
["neale","A Commentary on the Psalms from Primitive and Mediaeval Writers","J. M. Neale and R. F. Littledale","1860 to 1874","revival","Commentary","The best route in English into medieval reading and liturgical use.",[["StudyLight","https://www.studylight.org/commentaries/eng/nlp.html"],["Volume 1, PDF","https://biblicalstudies.org.uk/book_commentary-psalms_neale.html"]]],
["perowne","The Book of Psalms","J. J. Stewart Perowne","1864 to 1868","revival","Commentary","A new translation with careful introductions and notes."],
["spurgeon","The Treasury of David","Charles Spurgeon","1869 to 1885","revival","Commentary","Exposition, quotations and sermon ideas for every verse. If you own one older commentary on the Psalms, this is the usual choice.",[G(79723),K("spurgeon/treasury1.html"),["Sacred Texts, psalm by psalm","https://www.sacred-texts.com/bib/cmt/tod/int000.htm"]]],
["maclaren","The Psalms, in The Expositor's Bible","Alexander Maclaren","1893 to 1894","revival","Commentary","Three volumes by one of the finest preachers of the 19th century.",[G(42445).with(0,"Volume 1"),G(42488).with(0,"Volume 2"),G(44027).with(0,"Volume 3")]],
["whitham","The Christian Use of the Psalter","A. R. Whitham","1908","modern","Guide","Lectures on praying the whole Psalter in public worship.",[G(33492)]],
["kirkpatrick","The Book of Psalms","A. F. Kirkpatrick","1891 to 1901","revival","Commentary","The Cambridge Bible volume. Concise, and still useful on wording."],
["prothero","The Psalms in Human Life","Rowland E. Prothero","1903","modern","History","The classic account of what the Psalms have meant in people's lives across Christian history.",[["Princeton Seminary","https://commons.ptsem.edu/id/psalmsinhumanlif00ernl"]]],
["gunkel","Introduction to Psalms","Hermann Gunkel","1933","modern","Study","Founded the study of psalm types. Completed by Joachim Begrich."],
["bonhoeffer","Psalms: The Prayer Book of the Bible","Dietrich Bonhoeffer","1940","modern","Prayer","Very short, and the best modern introduction to praying the Psalms with Christ."],
["lewis","Reflections on the Psalms","C. S. Lewis","1958","modern","Guide","An honest layman's essays on praise, judgment and the cursing psalms."],
["kidner","Psalms 1 to 72 and Psalms 73 to 150","Derek Kidner","1973, 1975","modern","Commentary","Tyndale commentaries. Brief, reverent and hard to beat for Bible study leaders."],
["brueggemann","The Message of the Psalms","Walter Brueggemann","1984","modern","Study","Groups the psalms as orientation, disorientation and new orientation."],
["wilson","The Editing of the Hebrew Psalter","Gerald H. Wilson","1985","modern","Study","The academic study that opened up the shape of the Psalter as a book."],
["peterson","Answering God","Eugene H. Peterson","1989","modern","Prayer","The Psalms as tools for learning to pray."],
["peterson2","A Long Obedience in the Same Direction","Eugene H. Peterson","1980","modern","Guide","Discipleship through the fifteen Songs of Ascents."],
["holladay","The Psalms through Three Thousand Years","William L. Holladay","1993","modern","History","A full history of the Psalter in Jewish and Christian use."],
["gillingham","Psalms Through the Centuries","Susan Gillingham","2008 to 2022","modern","History","Three volumes on how each psalm has been read, sung, painted and prayed."],
["accs","Psalms, in the Ancient Christian Commentary on Scripture","Craig Blaising, Carmen Hardin and Quentin Wesselschmidt, editors","2007 to 2008","modern","Commentary","Two volumes of selected patristic comment, arranged verse by verse."],
["rcs","Psalms, in the Reformation Commentary on Scripture","Herman Selderhuis, editor","2015 to 2018","modern","Commentary","The same approach for the 16th century, with voices beyond Luther and Calvin."],
["waltke","The Psalms as Christian Worship","Bruce Waltke and James Houston","2010","modern","History","Selected psalms, each with the history of its interpretation beside a fresh exposition."],
["keller","The Songs of Jesus","Timothy and Kathy Keller","2015","modern","Prayer","A year of daily readings through every verse of the Psalms."],
["longman","How to Read the Psalms","Tremper Longman III","1988","modern","Guide","A friendly start on Hebrew poetry and psalm types for groups and new readers."]
];

// Short introductions to the most quoted writers.
const BIOS = {
"John Calvin":"Reformer and pastor at Geneva. He preached and lectured on the Psalms for years, and called them “an anatomy of all the parts of the soul.”",
"Charles Spurgeon":"Baptist preacher in London. He worked on The Treasury of David for some twenty years. Psalms 1 to 26 are here in full; History and use links to the rest.",
"Alexander Maclaren":"Baptist preacher in Manchester, known for clear and vivid exposition. His notes treat each psalm as a whole.",
"Isaac Watts":"English pastor and hymn writer. His version of the Psalms puts David's words into the language of the New Testament.",
"Augustine of Hippo":"Bishop in North Africa. He preached or dictated on every psalm, hearing in them the voice of the whole Christ, head and body.",
"Theodoret of Cyrus":"Bishop near Antioch in Syria. He wrote a clear, brief commentary on the entire Psalter.",
"Jerome":"Bible translator and monk at Bethlehem. He produced three Latin versions of the Psalms and preached on them to his community.",
"Ambrose of Milan":"Bishop of Milan who baptized Augustine. He wrote on twelve psalms and at length on Psalm 119, and brought new congregational singing to the West.",
"John Chrysostom":"Preacher at Antioch and archbishop of Constantinople. His name means “golden mouth.”",
"Thomas Aquinas":"Dominican theologian. His final Bible lectures were on the Psalms.",
"Origen of Alexandria":"The most learned Bible scholar of the early church, and a prolific preacher on the Psalms. Some later teachings linked with his name were condemned in 553.",
"Basil of Caesarea":"Bishop in Cappadocia, a shaper of Eastern monastic life and defender of the Nicene faith.",
"Eusebius of Caesarea":"Bishop, and author of the first great history of the church.",
"Tertullian":"North African writer, and the first major Christian author in Latin.",
"Cyril of Alexandria":"Archbishop who defended the unity of Christ's person at Ephesus in 431.",
"Athanasius of Alexandria":"Archbishop exiled five times for the Nicene faith. His Letter to Marcellinus is the classic short guide to the Psalms.",
"Bonaventure":"Franciscan theologian and minister general of his order.",
"John Cassian":"Monk who carried the teaching of the Egyptian desert to Gaul.",
"Clement of Alexandria":"Teacher at Alexandria who brought Greek learning and Christian faith together.",
"Gregory of Nyssa":"Basil's younger brother, and author of a treatise on the headings of the Psalms.",
"Gregory the Dialogist":"Pope Gregory the Great, pastor and reformer, who sent the mission to England.",
"Cyril of Jerusalem":"Bishop whose lectures prepared new believers for baptism.",
"Gregory of Nazianzus":"Bishop and poet, called “the Theologian” in the East.",
"Cyprian":"Bishop of Carthage, martyred in 258.",
"Justin Martyr":"Philosopher and teacher at Rome who argued from the Psalms that Jesus is the Christ.",
"Irenaeus":"Bishop of Lyons, who learned from Polycarp and wrote against the Gnostics.",
"Hippolytus of Rome":"Roman presbyter and commentator of the early third century.",
"Hilary of Poitiers":"Bishop in Gaul and the first major Latin commentator on the Psalms.",
"John of the Cross":"Spanish Carmelite, poet and spiritual writer.",
"John Damascene":"Monk near Jerusalem, hymn writer and defender of icons.",
"Leo the Great":"Bishop of Rome from 440 to 461, whose letter on Christ guided the Council of Chalcedon.",
"Clement of Rome":"Leader in the church at Rome near the end of the first century.",
"Bede":"Northumbrian monk, historian and Bible teacher.",
"Bernard of Clairvaux":"Cistercian abbot and preacher, known for his sermons on Psalm 91 and the Song of Songs.",
"Ephrem the Syrian":"Deacon and the great hymn writer of the Syriac church.",
"Aphrahat the Persian Sage":"Early Syriac writer who lived under Persian rule.",
"Isaac of Nineveh":"Bishop and hermit whose writings on prayer are loved across the Eastern churches.",
"Theodore of Mopsuestia":"Bishop and leading voice of the Antioch school of interpretation. His work was condemned in 553.",
"Apostolic Constitutions":"A fourth-century Syrian collection of church order and prayers. It names Psalm 63 for the morning and Psalm 141 for the evening."
};
