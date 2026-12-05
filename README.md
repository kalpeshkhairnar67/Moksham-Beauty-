# Moksham Beauty Salon Website (Full Stack)
Frontend (nginx) + Backend (Node/Express) + Database (PostgreSQL) + Admin panel (/admin.html)

## Local run
    cp .env.example .env     # edit passwords
    docker compose up -d --build
    open http://localhost    # admin: http://localhost/admin.html

## GitHub + Jenkins automation
1. Push this folder to a GitHub repo.
2. Jenkins server needs Docker + Docker Compose installed (jenkins user in `docker` group).
3. Jenkins > Credentials > add "Secret file" with ID `salon-env` (upload your real .env).
4. Jenkins > New Item > Pipeline > "Pipeline script from SCM" > your repo URL, script path `Jenkinsfile`.
5. Tick "GitHub hook trigger for GITScm polling".
6. GitHub repo > Settings > Webhooks > `http://<jenkins-ip>:8080/github-webhook/` (push event).
Now every `git push` builds and deploys automatically.
