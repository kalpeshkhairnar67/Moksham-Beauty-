pipeline {
  agent any
  triggers { githubPush() }
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Prepare env') {
      steps {
        withCredentials([file(credentialsId: 'salon-env', variable: 'ENVFILE')]) {
          sh 'cp "$ENVFILE" .env'
        }
      }
    }
    stage('Build') { steps { sh 'docker compose build' } }
    stage('Deploy') { steps { sh 'docker compose up -d --remove-orphans' } }
    stage('Cleanup') { steps { sh 'docker image prune -f' } }
  }
  post {
    always { sh 'rm -f .env' }
    failure { echo 'Build failed - check console output' }
  }
}
