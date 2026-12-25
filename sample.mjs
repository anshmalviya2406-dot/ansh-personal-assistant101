export function sampleItems() {
  const ago = minutes => new Date(Date.now() - minutes * 60000).toISOString();
  return [
    ['demo:1','Gmail','Business','Proposal review for Monday','Aarav Mehta · Please review the revised proposal before our Monday call.',4,1,'incoming'],
    ['demo:2','Telegram','Bot','Project updates','The landing page copy is ready for review.',18,1,'incoming'],
    ['demo:li','LinkedIn','Profile','LinkedIn profile snapshot','Example professional profile update.',25,0,'update'],
    ['demo:ig','Instagram','Creator','Instagram conversation','Example inquiry about a collaboration.',30,0,'incoming'],
    ['demo:3','Gmail','Personal','Your monthly account statement','Your statement is ready to view in Gmail.',42,0,'incoming'],
    ['demo:4','Zerodha Kite','Portfolio','Holdings snapshot','Example portfolio snapshot imported for review.',76,0,'update'],
    ['demo:5','Gmail','Outreach','Follow-up on partnership','You sent a follow-up regarding the partnership discussion.',120,0,'outgoing'],
    ['demo:6','Apple Fitness','Imported','Morning workout','Example workout: 32 minutes of walking.',180,0,'update'],
    ['demo:7','Gmail','Business','Meeting notes and next steps','The team shared notes from the planning meeting.',260,1,'incoming'],
    ['demo:8','WhatsApp','Imported','Client conversation','Example message: Can we schedule a call this week?',330,0,'incoming']
  ].map(([id,source,account,title,body,minutes,unread,direction]) => ({id,source,account,title,body,stamp:ago(minutes),unread,direction}));
}
