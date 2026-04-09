from django.http import HttpResponse, JsonResponse
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from .functions import (test_app_func)
import json




@api_view(['POST'])
@authentication_classes([])
@permission_classes([])
def test_app(request):
    data = request.data
    function = test_app_func(data)
    
    if hasattr(function, 'status_code'):
            if function.status_code == 200:
                message = 'success'
                response = function.content.decode('utf-8')
                return JsonResponse({'message' : message, 'response': response, 'status':function.status_code})
            # if function.status_code == 201:
            #     message = 'invalid question'
            #     response = function.content.decode('utf-8')
            #     return JsonResponse({'message' : message, 'response': response, 'status':function.status_code})