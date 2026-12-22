import re,urllib.request as req, urllib.parse as parse,html,http.cookiejar
url="https://rtais.wto.org/UI/PublicAllRTAList.aspx"
session=req.build_opener(req.HTTPCookieProcessor(http.cookiejar.CookieJar()))
p=session.open(url).read().decode()
open('/tmp/wto.html','w').write(p)
for i in [2,3]:
 fields=dict((k,html.unescape(v)) for k,v in re.findall('<input type="hidden" name="([^"]+)"[^>]*?value="([^"]*)"',p))
 fields.update(__EVENTTARGET='ctl00$ContentPlaceHolder1$UCNested$grdRTAList',__EVENTARGUMENT='Page$'+str(i))
 page=session.open(url,parse.urlencode(fields).encode()).read().decode()
 print(i,len(page),page.count('RTAIDHyperLink_'))
 open('/tmp/wto'+str(i)+'.html','w').write(page)
