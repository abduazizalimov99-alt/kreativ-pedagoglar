
import os, tempfile, unittest
os.environ['SECRET_KEY']='test-secret-key-long-enough'
fd, dbfile=tempfile.mkstemp(suffix='.db'); os.close(fd)
os.environ['DATABASE_URL']='sqlite:///'+dbfile
import sys
sys.path.insert(0,os.path.dirname(os.path.dirname(__file__)))
import app as project
class PlatformTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  project.app.config.update(TESTING=True,WTF_CSRF_ENABLED=False,SQLALCHEMY_DATABASE_URI='sqlite://')
  with project.app.app_context(): project.db.drop_all();project.db.create_all()
 def setUp(self):
  self.client=project.app.test_client()
  with project.app.app_context():
   project.db.session.remove()
   project.db.drop_all();project.db.create_all()
 def register(self):
  return self.client.post('/register',data={'name':'Test O‘qituvchi','email':'teacher@example.com','password':'password123','confirm':'password123'},follow_redirects=True)
 def create_test(self):
  self.register()
  data={'title':'Matematika testi','description':'Sinov','game_type':'basketbol','settings':{'require_name':True,'passing_score':60},'questions':[{'type':'choice','prompt':'2 + 2 = ?','options':['3','4'],'correct':1,'points':5},{'type':'open','prompt':'Izoh bering','expected':'To‘rt','points':2}]}
  r=self.client.post('/api/tests',json=data)
  self.assertEqual(r.status_code,201,r.get_json())
  return r.get_json()
 def test_registration_and_dashboard(self):
  r=self.register();self.assertEqual(r.status_code,200);self.assertIn(b'Xush kelibsiz',r.data)
  self.assertEqual(self.client.get('/dashboard').status_code,200)
 def test_create_public_submission_results(self):
  out=self.create_test(); self.assertRegex(out['code'],r'^[1-9]\d{5}$'); slug=self.client.post('/api/join',json={'code':out['code']}).get_json()['url'].split('/')[-1]
  public=self.client.get('/api/public/'+slug);self.assertEqual(public.status_code,200)
  q=public.get_json()['questions'];self.assertNotIn('correct_answer',q[0]);self.assertNotIn('correct',q[0])
  check=self.client.post('/api/public/'+slug+'/check',json={'question_id':q[0]['id'],'answer':'1'})
  self.assertTrue(check.get_json()['correct'])
  sub=self.client.post('/api/public/'+slug+'/submit',json={'student_name':'Ali','answers':[{'question_id':q[0]['id'],'answer':'1'},{'question_id':q[1]['id'],'answer':'To‘rt'}]})
  self.assertEqual(sub.status_code,201);self.assertEqual(sub.get_json()['score'],5)
  test_id=out['id'];self.assertEqual(self.client.get(f'/tests/{test_id}/results').status_code,200)

 def test_backup_export_import_roundtrip(self):
  info=self.create_test()
  data=self.client.get('/api/backup/export').get_json()
  self.assertEqual(len(data['tests']),1);self.assertEqual(data['tests'][0]['title'],'Matematika testi')
  r=self.client.post('/api/backup/import',json=data);self.assertEqual(r.get_json()['skipped'],1)
  self.client.delete(f"/api/tests/{info['id']}")
  r=self.client.post('/api/backup/import',json=data);self.assertEqual(r.get_json()['added'],1)
  again=self.client.get('/api/backup/export').get_json()['tests'][0]
  self.assertEqual(again['questions'],data['tests'][0]['questions']);self.assertEqual(again['join_code'],data['tests'][0]['join_code'])
  self.assertEqual(self.client.post('/api/backup/import',json={'tests':[]}).status_code,400)
  self.assertEqual(self.client.get('/api/backup/export?download=1').headers['Content-Disposition'].startswith('attachment'),True)
 def test_join_by_code(self):
  out=self.create_test()
  ok=self.client.post('/api/join',json={'code':out['code']});self.assertEqual(ok.status_code,200);self.assertIn('/test/',ok.get_json()['url'])
  spaced=self.client.post('/api/join',json={'code':out['code'][:3]+' '+out['code'][3:]});self.assertEqual(spaced.status_code,200)
  self.assertEqual(self.client.post('/api/join',json={'code':'000000'}).status_code,404)
  self.assertEqual(self.client.post('/api/join',json={'code':'12'}).status_code,404)
  self.assertEqual(self.client.get('/join/'+out['code']).status_code,302)
 def test_validation_and_logout(self):
  self.register()
  r=self.client.post('/api/tests',json={'title':'','questions':[]})
  self.assertEqual(r.status_code,400)
  self.assertEqual(self.client.post('/logout').status_code,302)
if __name__=='__main__': unittest.main()
