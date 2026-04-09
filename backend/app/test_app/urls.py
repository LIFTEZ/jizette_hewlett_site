#from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
'''If I ever want authentication for login/signup I can use the above import'''
from django.urls import path

from . import services

urlpatterns = {
    #CHAT APIS, for POSTS you don't need a / after the url example LLMChat
    # for GETS you do example LLMChat/
    path('test', services.test_app, name='test'), #call the test chat api
    
}