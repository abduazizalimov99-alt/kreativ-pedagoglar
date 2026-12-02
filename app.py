import os, json, secrets, re
from datetime import datetime, timezone, timedelta
from functools import wraps
from urllib.parse import urlparse
from flask import Flask, render_template, request, jsonify, redirect, url_for, flash, abort, session
from flask_sqlalchemy import SQLAlchemy
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from flask_wtf.csrf import CSRFProtect, generate_csrf
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.utils import secure_filename
from authlib.integrations.flask_client import OAuth
from sqlalchemy import func, text, inspect
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))
def stable_secret():
    """SECRET_KEY bo‘lmasa ham barcha worker va qayta ishga tushirishlarda bir xil kalit ishlatiladi (aks holda sessiya uziladi)."""
    key = os.getenv('SECRET_KEY')
    if key: return key
    folder = os.path.join(BASE_DIR, 'instance'); path = os.path.join(folder, 'secret_key')
    try:
        os.makedirs(folder, exist_ok=True)
        try:
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as f: f.write(secrets.token_hex(32))
        except FileExistsError: pass
        with open(path) as f: return f.read().strip()
    except OSError: return 'dev-only-change-this-secret-' + secrets.token_hex(8)
app = Flask(__name__)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
app.config.update(
    SECRET_KEY=stable_secret(),
    SQLALCHEMY_DATABASE_URI=(lambda uri: uri.replace('postgres://','postgresql+psycopg://',1).replace('postgresql://','postgresql+psycopg://',1) if uri.startswith(('postgres://','postgresql://')) else uri)(os.getenv('DATABASE_URL', 'sqlite:///' + os.path.join(BASE_DIR, 'kreativ.db'))),
    SQLALCHEMY_TRACK_MODIFICATIONS=False,
    SQLALCHEMY_ENGINE_OPTIONS={'pool_pre_ping': True, 'pool_recycle': 300},
    MAX_CONTENT_LENGTH=2 * 1024 * 1024,
    SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_SECURE=os.getenv('FLASK_ENV') == 'production' or os.getenv('RENDER') == 'true',
    PERMANENT_SESSION_LIFETIME=timedelta(days=30),
    SESSION_REFRESH_EACH_REQUEST=True,
    REMEMBER_COOKIE_DURATION=timedelta(days=30),
    REMEMBER_COOKIE_HTTPONLY=True, REMEMBER_COOKIE_SAMESITE='Lax',
    REMEMBER_COOKIE_SECURE=os.getenv('FLASK_ENV') == 'production' or os.getenv('RENDER') == 'true',
    WTF_CSRF_TIME_LIMIT=3600
)
db=SQLAlchemy(app)
IS_PROD = os.getenv('FLASK_ENV', '').lower() == 'production' or os.getenv('RENDER', '').lower() == 'true'
# Productionda SQLite Render kabi ephemeral filesystemda yo‘qoladi.
# Noto‘g‘ri konfiguratsiyada jim ishlash o‘rniga servisni ishga tushirmaymiz.
DB_IS_SQLITE = app.config['SQLALCHEMY_DATABASE_URI'].startswith('sqlite')
DB_EPHEMERAL = IS_PROD and DB_IS_SQLITE
if DB_EPHEMERAL:
    raise RuntimeError('Production uchun doimiy PostgreSQL kerak: DATABASE_URL sozlanmagan yoki SQLite ko‘rsatilgan. Servis ma’lumot yo‘qolishining oldini olish uchun ishga tushirilmadi.')
csrf=CSRFProtect(app)
login_manager=LoginManager(app); login_manager.login_view='login'
login_manager.login_message='Davom etish uchun tizimga kiring.'
limiter=Limiter(get_remote_address, app=app, default_limits=[], storage_uri=os.getenv('RATELIMIT_STORAGE_URI','memory://'))
oauth=OAuth(app)
if os.getenv('GOOGLE_CLIENT_ID') and os.getenv('GOOGLE_CLIENT_SECRET'):
    oauth.register(name='google', client_id=os.getenv('GOOGLE_CLIENT_ID'), client_secret=os.getenv('GOOGLE_CLIENT_SECRET'),
      server_metadata_url='https://accounts.google.com/.well-known/openid-configuration', client_kwargs={'scope':'openid email profile'})

def now(): return datetime.now(timezone.utc)
class User(UserMixin, db.Model):
    id=db.Column(db.Integer, primary_key=True)
    name=db.Column(db.String(120), nullable=False)
    email=db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash=db.Column(db.String(255))
    google_sub=db.Column(db.String(255), unique=True)
    created_at=db.Column(db.DateTime(timezone=True), default=now)
    tests=db.relationship('Test', backref='teacher', cascade='all, delete-orphan')
    def set_password(self,p): self.password_hash=generate_password_hash(p)
    def check_password(self,p): return bool(self.password_hash and check_password_hash(self.password_hash,p))
class Test(db.Model):
    id=db.Column(db.Integer, primary_key=True)
    user_id=db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), nullable=False, index=True)
    title=db.Column(db.String(180), nullable=False)
    description=db.Column(db.Text, default='')
    game_type=db.Column(db.String(20), default='random')
    settings=db.Column(db.JSON, default=dict)
    public_slug=db.Column(db.String(32), unique=True, nullable=False, index=True)
    join_code=db.Column(db.String(6), unique=True, index=True)
    is_published=db.Column(db.Boolean, default=True)
    created_at=db.Column(db.DateTime(timezone=True), default=now)
    updated_at=db.Column(db.DateTime(timezone=True), default=now, onupdate=now)
    questions=db.relationship('Question', backref='test', cascade='all, delete-orphan', order_by='Question.position')
    submissions=db.relationship('Submission', backref='test', cascade='all, delete-orphan')
class Question(db.Model):
    id=db.Column(db.Integer, primary_key=True)
    test_id=db.Column(db.Integer, db.ForeignKey('test.id', ondelete='CASCADE'), nullable=False, index=True)
    position=db.Column(db.Integer, nullable=False)
    question_type=db.Column(db.String(20), nullable=False)
    prompt=db.Column(db.Text, nullable=False)
    options=db.Column(db.JSON, default=list)
    correct_answer=db.Column(db.Integer)
    expected_answer=db.Column(db.Text)
    points=db.Column(db.Integer, default=1)
class Submission(db.Model):
    id=db.Column(db.Integer, primary_key=True)
    test_id=db.Column(db.Integer, db.ForeignKey('test.id', ondelete='CASCADE'), nullable=False, index=True)
    student_name=db.Column(db.String(120), nullable=False)
    score=db.Column(db.Float, default=0)
    max_score=db.Column(db.Float, default=0)
    correct_count=db.Column(db.Integer, default=0)
    question_count=db.Column(db.Integer, default=0)
    submitted_at=db.Column(db.DateTime(timezone=True), default=now)
    answers=db.relationship('SubmissionAnswer', backref='submission', cascade='all, delete-orphan')
class SubmissionAnswer(db.Model):
    id=db.Column(db.Integer, primary_key=True)
    submission_id=db.Column(db.Integer, db.ForeignKey('submission.id', ondelete='CASCADE'), nullable=False)
    question_id=db.Column(db.Integer, db.ForeignKey('question.id', ondelete='SET NULL'))
    answer=db.Column(db.Text, default='')
    is_correct=db.Column(db.Boolean)
    points_awarded=db.Column(db.Float, default=0)
    teacher_feedback=db.Column(db.Text, default='')
    question=db.relationship('Question')

@login_manager.user_loader
def load_user(uid): return db.session.get(User, int(uid))
@app.context_processor
def inject_csrf(): return {'csrf_token': generate_csrf, 'db_ephemeral': DB_EPHEMERAL}
@app.after_request
def security_headers(resp):
    resp.headers['X-Content-Type-Options']='nosniff'; resp.headers['X-Frame-Options']='SAMEORIGIN'
    resp.headers['Referrer-Policy']='strict-origin-when-cross-origin'
    resp.headers['Permissions-Policy']='camera=(), microphone=(), geolocation=()'
    return resp
@app.errorhandler(413)
def too_large(e): return jsonify(error='Yuborilgan ma’lumot hajmi juda katta.'),413
@app.errorhandler(429)
def limited(e): return jsonify(error='Juda ko‘p urinish. Biroz kutib qayta urinib ko‘ring.'),429
@app.errorhandler(404)
def not_found(e):
    if request.path.startswith('/api/'): return jsonify(error='Ma’lumot topilmadi.'),404
    return render_template('404.html'),404

def owner_test(test_id):
    t=db.session.get(Test,test_id)
    if not t or t.user_id != current_user.id: abort(404)
    return t
def validate_payload(data):
    if not isinstance(data,dict): raise ValueError('Ma’lumot formati noto‘g‘ri.')
    title=str(data.get('title','')).strip()
    if not title or len(title)>180: raise ValueError('Test nomi 1–180 belgidan iborat bo‘lishi kerak.')
    qs=data.get('questions')
    if not isinstance(qs,list) or not 1<=len(qs)<=100: raise ValueError('Testda 1 dan 100 tagacha savol bo‘lishi kerak.')
    clean=[]
    for i,q in enumerate(qs):
        if not isinstance(q,dict): raise ValueError(f'{i+1}-savol noto‘g‘ri.')
        prompt=str(q.get('prompt','')).strip()
        typ=q.get('type','choice')
        if not prompt or len(prompt)>2000: raise ValueError(f'{i+1}-savol matnini tekshiring.')
        points=max(1,min(100,int(q.get('points',1))))
        if typ=='choice':
            opts=q.get('options')
            if not isinstance(opts,list) or not 2<=len(opts)<=4 or any(not str(x).strip() for x in opts): raise ValueError(f'{i+1}-savol uchun 2–4 ta javob varianti kiriting.')
            correct=q.get('correct')
            if not isinstance(correct,int) or not 0<=correct<len(opts): raise ValueError(f'{i+1}-savolning to‘g‘ri javobini belgilang.')
            clean.append(dict(position=i,question_type='choice',prompt=prompt,options=[str(x).strip()[:500] for x in opts],correct_answer=correct,expected_answer=None,points=points))
        elif typ=='open':
            expected=str(q.get('expected','')).strip()
            if not expected or len(expected)>2000: raise ValueError(f'{i+1}-ochiq savol uchun namunaviy javob kiriting.')
            clean.append(dict(position=i,question_type='open',prompt=prompt,options=[],correct_answer=None,expected_answer=expected,points=points))
        else: raise ValueError('Savol turi noto‘g‘ri.')
    settings=data.get('settings') or {}
    # Game selection is intentionally removed: every test uses random 3D sports mini-games.
    game='random'
    # New tests use a random sports challenge on every question; legacy test types remain readable.
    time_limit=settings.get('time_limit')
    if time_limit not in (None,'',0,'0'):
        time_limit=max(1,min(180,int(time_limit)))
    return title, str(data.get('description',''))[:1500], game, {
      'time_limit':time_limit or None,'require_name':bool(settings.get('require_name',True)),
      'randomize':bool(settings.get('randomize',False)),'shuffle_answers':bool(settings.get('shuffle_answers',False)),
      'passing_score':max(0,min(100,int(settings.get('passing_score',60))))
    }, clean

@app.get('/')
def home(): return render_template('landing.html')
@app.route('/register',methods=['GET','POST'])
@limiter.limit('8 per minute',methods=['POST'])
def register():
    if current_user.is_authenticated: return redirect(url_for('dashboard'))
    if request.method=='POST':
        name=request.form.get('name','').strip(); email=request.form.get('email','').strip().lower(); pw=request.form.get('password',''); confirm=request.form.get('confirm','')
        if len(name)<2 or len(name)>120 or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email): flash('Ism yoki elektron pochta manzili noto‘g‘ri.','error')
        elif len(pw)<8: flash('Parol kamida 8 belgidan iborat bo‘lishi kerak.','error')
        elif pw!=confirm: flash('Parollar mos kelmadi.','error')
        elif User.query.filter_by(email=email).first(): flash('Bu elektron pochta allaqachon ro‘yxatdan o‘tgan.','error')
        else:
            u=User(name=name,email=email); u.set_password(pw); db.session.add(u); db.session.commit(); session.permanent = True; login_user(u, remember=True); return redirect(url_for('dashboard'))
    return render_template('auth.html',mode='register')
@app.route('/login',methods=['GET','POST'])
@limiter.limit('10 per minute',methods=['POST'])
def login():
    if current_user.is_authenticated: return redirect(url_for('dashboard'))
    if request.method=='POST':
        email=request.form.get('email','').strip().lower(); pw=request.form.get('password','')
        u=User.query.filter_by(email=email).first()
        if u and u.check_password(pw): session.permanent = True; login_user(u,remember=True); return redirect(request.args.get('next') if (request.args.get('next','').startswith('/') and not request.args.get('next','').startswith('//')) else url_for('dashboard'))
        flash('Elektron pochta yoki parol noto‘g‘ri.','error')
    return render_template('auth.html',mode='login')
@app.get('/auth/google')
def google_login():
    if 'google' not in oauth._clients: flash('Google orqali kirish hozircha sozlanmagan. Administrator GOOGLE_CLIENT_ID va GOOGLE_CLIENT_SECRET qiymatlarini kiritsin.','error'); return redirect(url_for('login'))
    return oauth.google.authorize_redirect(url_for('google_callback',_external=True))
@app.get('/auth/google/callback')
def google_callback():
    try:
        token=oauth.google.authorize_access_token(); info=token.get('userinfo') or oauth.google.userinfo()
        email=(info.get('email') or '').lower(); sub=info.get('sub')
        if not email or not info.get('email_verified'): flash('Google hisobining tasdiqlangan elektron pochtasi olinmadi.','error'); return redirect(url_for('login'))
        u=User.query.filter((User.google_sub==sub)|(User.email==email)).first()
        if not u: u=User(name=info.get('name','O‘qituvchi')[:120],email=email,google_sub=sub); db.session.add(u)
        else: u.google_sub=sub
        db.session.commit(); session.permanent = True; login_user(u, remember=True); return redirect(url_for('dashboard'))
    except Exception: app.logger.exception('Google OAuth error'); flash('Google orqali kirishda xatolik yuz berdi. Keyinroq urinib ko‘ring.','error'); return redirect(url_for('login'))
@app.post('/logout')
@login_required
def logout(): logout_user(); return redirect(url_for('home'))
@app.get('/dashboard')
@login_required
def dashboard():
    tests=Test.query.filter_by(user_id=current_user.id).order_by(Test.updated_at.desc()).limit(6).all()
    total=Test.query.filter_by(user_id=current_user.id).count()
    attempts=db.session.query(func.count(Submission.id)).join(Test).filter(Test.user_id==current_user.id).scalar() or 0
    avg=db.session.query(func.avg(Submission.score*100.0/func.nullif(Submission.max_score,0))).join(Test).filter(Test.user_id==current_user.id).scalar()
    return render_template('dashboard.html',tests=tests,total=total,attempts=attempts,avg=round(avg or 0))
@app.get('/tests')
@login_required
def my_tests():
    tests=Test.query.filter_by(user_id=current_user.id).order_by(Test.updated_at.desc()).all()
    return render_template('tests.html',tests=tests)
def editor_payload(test):
    if test is None:
        return None
    return {
        'title': test.title,
        'description': test.description,
        'game_type': test.game_type,
        'settings': test.settings or {},
        'questions': [
            {
                'type': q.question_type,
                'prompt': q.prompt,
                'options': q.options or [],
                'correct': q.correct_answer,
                'expected': q.expected_answer,
                'points': q.points,
            }
            for q in test.questions
        ],
    }

@app.get('/create')
@login_required
def create():
    return render_template('editor.html', test=None, edit_data=None)

@app.get('/tests/<int:test_id>/edit')
@login_required
def edit(test_id):
    test = owner_test(test_id)
    return render_template('editor.html', test=test, edit_data=editor_payload(test))
@app.get('/tests/<int:test_id>/preview')
@login_required
def preview_teacher(test_id):
    t=owner_test(test_id); return render_template('preview.html',test=t,teacher_preview=True)
@app.post('/api/tests')
@login_required
def api_create():
    try:
        title,desc,game,settings,qs=validate_payload(request.get_json())
        t=Test(user_id=current_user.id,title=title,description=desc,game_type=game,settings=settings,public_slug=secrets.token_urlsafe(9),join_code=new_join_code())
        for q in qs: t.questions.append(Question(**q))
        db.session.add(t); db.session.commit()
        return jsonify(id=t.id,code=t.join_code),201
    except (ValueError,TypeError) as e: return jsonify(error=str(e)),400
@app.put('/api/tests/<int:test_id>')
@login_required
def api_update(test_id):
    t=owner_test(test_id)
    try:
        title,desc,game,settings,qs=validate_payload(request.get_json())
        t.title=title;t.description=desc;t.game_type=game;t.settings=settings;t.updated_at=now()
        t.questions.clear()
        for q in qs: t.questions.append(Question(**q))
        db.session.commit(); return jsonify(ok=True)
    except (ValueError,TypeError) as e: db.session.rollback(); return jsonify(error=str(e)),400
@app.delete('/api/tests/<int:test_id>')
@login_required
def api_delete(test_id):
    t=owner_test(test_id); db.session.delete(t); db.session.commit(); return jsonify(ok=True)
def backup_test(t):
    d = editor_payload(t); d['join_code'] = t.join_code; d['created_at'] = t.created_at.isoformat() if t.created_at else None
    return d
@app.get('/api/backup/export')
@login_required
def backup_export():
    tests = Test.query.filter_by(user_id=current_user.id).order_by(Test.created_at).all()
    resp = jsonify(app='kreativ-pedagoglar', version=1, exported_at=now().isoformat(), tests=[backup_test(t) for t in tests])
    if request.args.get('download'): resp.headers['Content-Disposition'] = f'attachment; filename=kreativ-testlar-{now():%Y-%m-%d}.json'
    resp.headers['Cache-Control'] = 'no-store'
    return resp
@app.post('/api/backup/import')
@login_required
@limiter.limit('10 per minute')
def backup_import():
    data = request.get_json(silent=True)
    items = data.get('tests') if isinstance(data, dict) else None
    if not isinstance(items, list) or not items: return jsonify(error='Zaxira fayli noto‘g‘ri yoki bo‘sh.'), 400
    if len(items) > 300: return jsonify(error='Bir vaqtda 300 tadan ortiq test tiklab bo‘lmaydi.'), 400
    have = {(t.title, tuple(q.prompt for q in t.questions)) for t in Test.query.filter_by(user_id=current_user.id).all()}
    added = skipped = failed = 0
    for item in items:
        try:
            title, desc, game, settings, qs = validate_payload(item)
        except (ValueError, TypeError, AttributeError): failed += 1; continue
        if (title, tuple(q['prompt'] for q in qs)) in have: skipped += 1; continue
        code = str(item.get('join_code') or '') if isinstance(item, dict) else ''
        if not (re.fullmatch(r'\d{6}', code) and not Test.query.filter_by(join_code=code).first()): code = new_join_code()
        t = Test(user_id=current_user.id, title=title, description=desc, game_type=game, settings=settings, public_slug=secrets.token_urlsafe(9), join_code=code)
        for q in qs: t.questions.append(Question(**q))
        db.session.add(t); db.session.commit(); have.add((title, tuple(q['prompt'] for q in qs))); added += 1
    return jsonify(ok=True, added=added, skipped=skipped, failed=failed)
@app.get('/api/tests/<int:test_id>/link')
@login_required
def api_link(test_id):
    t=owner_test(test_id); return jsonify(code=t.join_code)
@app.post('/api/join')
@limiter.limit('20 per minute')
def api_join():
    code=re.sub(r'\D','',str((request.get_json(silent=True) or {}).get('code','')))
    t=Test.query.filter_by(join_code=code,is_published=True).first() if len(code)==6 else None
    if not t: return jsonify(error='Bunday kodli test topilmadi. Kodni tekshiring.'),404
    return jsonify(url=url_for('public_test',slug=t.public_slug))
@app.get('/join/<code>')
@limiter.limit('30 per minute')
def join_by_code(code):
    t=Test.query.filter_by(join_code=code,is_published=True).first_or_404()
    return redirect(url_for('public_test',slug=t.public_slug))
@app.get('/test/<slug>')
def public_test(slug):
    t=Test.query.filter_by(public_slug=slug,is_published=True).first_or_404()
    return render_template('play.html',test=t)
@app.get('/api/public/<slug>')
def public_data(slug):
    t=Test.query.filter_by(public_slug=slug,is_published=True).first_or_404()
    return jsonify(id=t.id,title=t.title,description=t.description,game_type=t.game_type,settings={k:v for k,v in (t.settings or {}).items() if k in ('time_limit','require_name','passing_score','randomize','shuffle_answers')},
      questions=[dict(id=q.id,type=q.question_type,prompt=q.prompt,options=q.options if q.question_type=='choice' else [],points=q.points) for q in t.questions])
@app.post('/api/public/<slug>/check')
@limiter.limit('90 per minute')
def check_public_answer(slug):
    t=Test.query.filter_by(public_slug=slug,is_published=True).first_or_404()
    data=request.get_json(silent=True) or {}
    try: qid=int(data.get('question_id')); q=Question.query.filter_by(id=qid,test_id=t.id).first()
    except (TypeError,ValueError): q=None
    if not q: return jsonify(error='Savol topilmadi.'),404
    if q.question_type=='open': return jsonify(review_required=True)
    try: selected=int(data.get('answer'))
    except (TypeError,ValueError): selected=-1
    return jsonify(correct=selected==q.correct_answer, points=q.points if selected==q.correct_answer else 0)

@app.post('/api/public/<slug>/submit')
@limiter.limit('12 per minute')
def submit_public(slug):
    t=Test.query.filter_by(public_slug=slug,is_published=True).first_or_404()
    data=request.get_json(silent=True) or {}; name=str(data.get('student_name','')).strip(); answers=data.get('answers')
    if not name or len(name)>120: return jsonify(error='Ism 1–120 belgidan iborat bo‘lishi kerak.'),400
    if not isinstance(answers,list) or len(answers)!=len(t.questions): return jsonify(error='Javoblar to‘liq emas.'),400
    answer_map={}
    for item in answers:
        if not isinstance(item,dict): return jsonify(error='Javoblar formati noto‘g‘ri.'),400
        try: qid=int(item.get('question_id'))
        except (TypeError,ValueError): return jsonify(error='Savol identifikatori noto‘g‘ri.'),400
        if qid in answer_map: return jsonify(error='Takroriy javob yuborildi.'),400
        answer_map[qid]=item
    if set(answer_map) != {q.id for q in t.questions}: return jsonify(error='Savollar to‘liq javoblanmagan.'),400
    s=Submission(test_id=t.id,student_name=name,question_count=len(t.questions),max_score=sum(q.points for q in t.questions))
    db.session.add(s); db.session.flush(); correct_count=0; review=[]
    for q in t.questions:
        ans=answer_map[q.id]
        value=str(ans.get('answer',''))[:2000]
        correct=None; points=0; feedback=''
        if q.question_type=='choice':
            try: correct=int(value)==q.correct_answer
            except: correct=False
            if correct: points=q.points; correct_count+=1
            feedback='To‘g‘ri!' if correct else 'Keyingi safar yana urinib ko‘ring.'
        db.session.add(SubmissionAnswer(submission_id=s.id,question_id=q.id,answer=value,is_correct=correct,points_awarded=points,teacher_feedback=feedback))
        review.append({'correct':correct,'points':points,'max_points':q.points,'type':q.question_type})
    s.score=sum(x['points'] for x in review); s.correct_count=correct_count
    db.session.commit()
    return jsonify(id=s.id,score=s.score,max_score=s.max_score,correct_count=s.correct_count,question_count=s.question_count,review=review),201
@app.get('/tests/<int:test_id>/results')
@login_required
def results(test_id):
    t=owner_test(test_id); subs=Submission.query.filter_by(test_id=t.id).order_by(Submission.submitted_at.desc()).all()
    avg=round(sum((s.score/s.max_score*100) for s in subs if s.max_score)/max(1,len([s for s in subs if s.max_score])),1)
    return render_template('results.html',test=t,subs=subs,avg=avg)
@app.get('/tests/<int:test_id>/results/<int:submission_id>')
@login_required
def result_detail(test_id,submission_id):
    t=owner_test(test_id); s=Submission.query.filter_by(id=submission_id,test_id=t.id).first_or_404()
    return render_template('result_detail.html',test=t,submission=s)
@app.post('/api/answers/<int:answer_id>/review')
@login_required
def review_answer(answer_id):
    a=SubmissionAnswer.query.get_or_404(answer_id); owner_test(a.submission.test_id)
    data=request.get_json(silent=True) or {}
    try: points=float(data.get('points',0))
    except: points=0
    if a.question.question_type!='open': return jsonify(error='Faqat ochiq savollar baholanadi.'),400
    points=max(0,min(a.question.points,points)); a.points_awarded=points; a.is_correct=points>=a.question.points*.65; a.teacher_feedback=str(data.get('feedback',''))[:700]
    sub=a.submission; sub.score=sum(x.points_awarded for x in sub.answers)
    sub.correct_count=sum(1 for x in sub.answers if x.is_correct)
    db.session.commit(); return jsonify(ok=True,score=sub.score,max_score=sub.max_score)
@app.get('/settings')
@login_required
def settings(): return render_template('settings.html')
@app.post('/settings')
@login_required
def update_settings():
    name=request.form.get('name','').strip()
    if len(name)<2 or len(name)>120: flash('Ism 2–120 belgidan iborat bo‘lishi kerak.','error')
    else: current_user.name=name; db.session.commit(); flash('Sozlamalar saqlandi.','success')
    return redirect(url_for('settings'))
@app.get('/health')
def health(): return jsonify(status='ok',database='connected' if db.session.execute(text('SELECT 1')).scalar()==1 else 'unknown')
def new_join_code():
    """Takrorlanmas 6 xonali kod (100000–999999)."""
    for _ in range(50):
        code=str(100000+secrets.randbelow(900000))
        if not Test.query.filter_by(join_code=code).first(): return code
    raise RuntimeError('Kod yaratib bo‘lmadi')
def ensure_join_codes():
    """Eski bazalarda join_code ustunini qo‘shadi va kodsiz testlarga kod beradi."""
    cols={c['name'] for c in inspect(db.engine).get_columns('test')}
    if 'join_code' not in cols:
        db.session.execute(text('ALTER TABLE "test" ADD COLUMN join_code VARCHAR(6)')); db.session.commit()
    db.session.execute(text('CREATE UNIQUE INDEX IF NOT EXISTS ix_test_join_code ON "test" (join_code)')); db.session.commit()
    for t in Test.query.filter(Test.join_code.is_(None)).all(): t.join_code=new_join_code(); db.session.commit()
with app.app_context():
    db.create_all(); ensure_join_codes()
if __name__=='__main__': app.run(host='0.0.0.0',port=int(os.getenv('PORT',5000)),debug=False)
