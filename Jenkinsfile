
pipeline {
  agent any

  triggers {
    githubPush()
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Prepare env') {
      steps {
        withCredentials([
          file(credentialsId: 'salon-env', variable: 'ENVFILE')
        ]) {
          sh 'cp "$ENVFILE" .env'
        }
      }
    }

    stage('Build') {
      steps {
        sh 'docker compose build'
      }
    }

    stage('Admin Approval') {
      steps {
        timeout(time: 30, unit: 'MINUTES') {
          input(
            message: 'Admin: Approve deployment to production?',
            ok: 'Approve',
            submitter: 'admin'
          )
        }
      }
    }

    stage('Deploy') {
      steps {
        sh 'docker compose up -d --remove-orphans'
      }
    }

    stage('Cleanup') {
      steps {
        sh 'docker image prune -f'
      }
    }
  }

  post {
    always {
      sh 'rm -f .env'
    }

    failure {
      echo 'Build failed or deployment was aborted - check console output'
    }
  }
}
